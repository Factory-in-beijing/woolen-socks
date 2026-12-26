import type { Clock } from "../clock.ts";
import type { Tx, UnitOfWork } from "../domain/tx.ts";
import type { Logger } from "../logger.ts";
import { changed, jobMachine, newJob, type Job, type JobSpec } from "./job.ts";
import type { JobDispatcher, JobStore } from "./ports.ts";

export type JobHandler = (
  payload: Readonly<Record<string, unknown>>,
  ctx: { jobId: string; aggregateId: string; eventVersion: number; attempt: number },
) => Promise<void>;
export type JobHandlers = Readonly<Record<string, JobHandler>>;

export interface RunnerDeps {
  uow: UnitOfWork;
  store: JobStore;
  dispatcher: JobDispatcher;
  clock: Clock;
  logger: Logger;
  handlers: JobHandlers;
  /** Keep in sync with the Cloud Tasks queue retry config (Terraform). */
  maxAttempts: number;
  /** How long a running job is considered owned by one worker before it may be reclaimed after a crash. */
  leaseMs: number;
}

export type RunOutcome = "done" | "retry" | "failed" | "skipped";

/**
 * Runs a use case and lets it enqueue jobs *in the same transaction* as its business change.
 * After the commit the jobs are dispatched; a dispatch outage is logged and healed by the sweeper, never surfaced
 * as a business failure (the effect is already committed).
 */
export async function runWithJobs<T>(
  deps: Pick<RunnerDeps, "uow" | "store" | "dispatcher" | "clock" | "logger">,
  work: (tx: Tx, enqueue: (spec: JobSpec) => void) => Promise<T>,
): Promise<T> {
  const created: Job[] = [];
  const result = await deps.uow.run(async (tx) => {
    created.length = 0; // the transaction body may be re-run on contention
    return work(tx, (spec) => {
      const job = newJob(spec, deps.clock.now());
      deps.store.create(tx, job);
      created.push(job);
    });
  });
  for (const job of created) await dispatchOne(deps, job);
  return result;
}

async function dispatchOne(
  deps: Pick<RunnerDeps, "store" | "dispatcher" | "clock" | "logger">,
  job: Pick<Job, "id" | "runAt">,
  /** Set when an earlier dispatch already failed: a job that still cannot be queued must be noticed. */
  overdue = false,
): Promise<boolean> {
  try {
    await deps.dispatcher.dispatch(job);
    await deps.store.markDispatched(job.id, deps.clock.now());
    return true;
  } catch (err) {
    if (overdue) {
      deps.logger.error({ err, jobId: job.id, alert: "job_stuck" }, "job still cannot be queued");
    } else {
      deps.logger.warn({ err, jobId: job.id }, "job dispatch failed; the sweeper will retry");
    }
    return false;
  }
}

/** Scheduler-driven: re-dispatches pending jobs that never made it to the queue. Returns how many were dispatched. */
export async function sweepUndispatched(
  deps: Pick<RunnerDeps, "store" | "dispatcher" | "clock" | "logger">,
  opts: { olderThanMs: number; limit: number },
): Promise<number> {
  const cutoff = new Date(deps.clock.now().getTime() - opts.olderThanMs);
  let dispatched = 0;
  for (const job of await deps.store.listUndispatched(cutoff, opts.limit)) {
    if (await dispatchOne(deps, job, true)) dispatched += 1;
  }
  return dispatched;
}

/** A job nobody is working on any more becomes `failed`. The caller raises the alert after the commit. */
function giveUp(store: JobStore, tx: Tx, job: Job, now: Date): Job {
  const state =
    job.state === "pending"
      ? jobMachine.next("pending", "giveUp")
      : jobMachine.next("running", "fail");
  const failed = changed(job, { state, leaseUntil: null, lastError: "Abandoned" }, now);
  store.put(tx, failed);
  return failed;
}

/** Terminal failure: a log-based alert fires on this exact field (principle 8: failure → alert, never silent). */
const alertFailed = (logger: Logger, job: Job, err?: unknown): void =>
  logger.error(
    { err, jobId: job.id, jobType: job.type, attempts: job.attempts, alert: "job_failed" },
    "job failed permanently",
  );

const isLeased = (job: Job, now: Date): boolean =>
  job.leaseUntil !== null && job.leaseUntil.getTime() > now.getTime();

/**
 * Scheduler-driven: the queue stops delivering after its last attempt, and a job it dropped would otherwise stay
 * pending or running for ever without anybody hearing of it.
 */
export async function sweepAbandoned(
  deps: Pick<RunnerDeps, "uow" | "store" | "clock" | "logger">,
  opts: { olderThanMs: number; limit: number },
): Promise<number> {
  const now = deps.clock.now();
  const cutoff = new Date(now.getTime() - opts.olderThanMs);
  let failed = 0;
  for (const { id } of await deps.store.listUnfinished(cutoff, opts.limit)) {
    const abandoned = await deps.uow.run(async (tx) => {
      const job = await deps.store.get(tx, id);
      if (!job || job.state === "succeeded" || job.state === "failed") return undefined;
      // Delayed work is not late, a leased job is being worked on, and an unqueued one is the other sweep's.
      if (job.runAt >= cutoff || isLeased(job, now)) return undefined;
      if (job.state === "pending" && (!job.dispatchedAt || job.dispatchedAt >= cutoff))
        return undefined;
      return giveUp(deps.store, tx, job, now);
    });
    if (abandoned) {
      alertFailed(deps.logger, abandoned);
      failed += 1;
    }
  }
  return failed;
}

/**
 * Handler entry point for one delivery of one job. Idempotent: terminal jobs are skipped, a live lease defers to the
 * other worker, and an expired lease (crashed worker) is reclaimed. External calls happen outside any transaction.
 */
export async function runJob(deps: RunnerDeps, jobId: string): Promise<RunOutcome> {
  type Claim = { job: Job } | { dropped: Job } | "skipped" | "retry";
  const claimed = await deps.uow.run(async (tx): Promise<Claim> => {
    const job = await deps.store.get(tx, jobId);
    if (!job || job.state === "succeeded" || job.state === "failed") return "skipped";
    const now = deps.clock.now();
    let current = job;
    if (current.state === "running") {
      if (isLeased(current, now)) return "retry";
      // Its worker died. Out of attempts, it is not started again: it may be what kills them.
      if (current.attempts >= deps.maxAttempts) {
        return { dropped: giveUp(deps.store, tx, current, now) };
      }
      current = { ...current, state: jobMachine.next("running", "retry"), leaseUntil: null };
    }
    const started = changed(
      current,
      {
        state: jobMachine.next(current.state, "start"),
        attempts: current.attempts + 1,
        leaseUntil: new Date(now.getTime() + deps.leaseMs),
      },
      now,
    );
    deps.store.put(tx, started);
    return { job: started };
  });
  if (typeof claimed === "string") return claimed;
  if ("dropped" in claimed) {
    alertFailed(deps.logger, claimed.dropped);
    return "failed";
  }
  const { job } = claimed;

  const handler = deps.handlers[job.type];
  if (!handler) return finish(deps, job, "fail", new Error("UnknownJobType"));
  try {
    await handler(job.payload, {
      jobId: job.id,
      aggregateId: job.aggregateId,
      eventVersion: job.eventVersion,
      attempt: job.attempts,
    });
  } catch (err) {
    return finish(deps, job, job.attempts >= deps.maxAttempts ? "fail" : "retry", err);
  }
  return finish(deps, job, "succeed");
}

async function finish(
  deps: RunnerDeps,
  job: Job,
  event: "succeed" | "retry" | "fail",
  err?: unknown,
): Promise<RunOutcome> {
  const lastError = err instanceof Error ? err.name : err === undefined ? null : "UnknownError";
  const recorded = await deps.uow.run(async (tx) => {
    const fresh = await deps.store.get(tx, job.id);
    // A worker that outlived its lease: another one has the job by now, and its result is the one that counts.
    if (fresh?.state !== "running" || fresh.attempts !== job.attempts) return false;
    const state = jobMachine.next(fresh.state, event);
    deps.store.put(tx, changed(fresh, { state, leaseUntil: null, lastError }, deps.clock.now()));
    return true;
  });
  if (!recorded) {
    deps.logger.warn({ err, jobId: job.id, attempt: job.attempts }, "late job result ignored");
    return "skipped";
  }
  if (event === "succeed") return "done";
  if (event === "retry") {
    deps.logger.warn({ err, jobId: job.id, attempt: job.attempts }, "job failed; will be retried");
    return "retry";
  }
  alertFailed(deps.logger, job, err);
  return "failed";
}
