import type { WorkspaceId } from "../domain/ids.ts";
import { defineStateMachine } from "../domain/state-machine.ts";

/**
 * pending → running → succeeded | failed, with running → pending as a retry.
 * `failed` is terminal and always accompanied by an alert; business operations are never silently dropped (principle 8).
 */
export const jobMachine = defineStateMachine({
  pending: { start: "running", giveUp: "failed" },
  running: { succeed: "succeeded", retry: "pending", fail: "failed" },
  succeeded: {},
  failed: {},
} as const);

export type JobState = "pending" | "running" | "succeeded" | "failed";

/**
 * A job is an outbox event (guide §5.11): `type` names what happened, so a new consumer can be added without
 * changing the producer. The event's version is `eventVersion`, because `version` is the stored document's (ADR-0009).
 */
export interface Job {
  /** Deterministic, chosen by the use case (e.g. `payout:<lessonId>`): create-only makes enqueueing idempotent. */
  readonly id: string;
  readonly type: string;
  /** Version of the payload's shape. */
  readonly eventVersion: number;
  readonly occurredAt: Date;
  /** The record the event is about. */
  readonly aggregateId: string;
  readonly payload: Readonly<Record<string, unknown>>;
  /** Owning workspace (owner field for support/admin queries); null for platform-level jobs. */
  readonly workspaceId: WorkspaceId | null;
  readonly state: JobState;
  readonly attempts: number;
  /** Version of the stored document, raised by every change. */
  readonly version: number;
  readonly createdAt: Date;
  readonly updatedAt: Date;
  readonly runAt: Date;
  /** null until a Cloud Task was created; the sweeper re-dispatches jobs that stay null. */
  readonly dispatchedAt: Date | null;
  readonly leaseUntil: Date | null;
  /** Error class name only — messages may contain PII (principle 15). */
  readonly lastError: string | null;
}

export interface JobSpec {
  readonly id: string;
  readonly type: string;
  readonly aggregateId: string;
  /** Defaults to 1; raise it when the payload's shape changes. */
  readonly eventVersion?: number;
  readonly payload: Readonly<Record<string, unknown>>;
  readonly workspaceId?: WorkspaceId;
  /** Defaults to "now". Used for delayed work such as hold expiry. */
  readonly runAt?: Date;
}

export function newJob(spec: JobSpec, now: Date): Job {
  return {
    id: spec.id,
    type: spec.type,
    eventVersion: spec.eventVersion ?? 1,
    occurredAt: now,
    aggregateId: spec.aggregateId,
    payload: spec.payload,
    workspaceId: spec.workspaceId ?? null,
    state: "pending",
    attempts: 0,
    version: 1,
    createdAt: now,
    updatedAt: now,
    runAt: spec.runAt ?? now,
    dispatchedAt: null,
    leaseUntil: null,
    lastError: null,
  };
}

/** Every change to a stored job goes through here. */
export const changed = (job: Job, patch: Partial<Job>, now: Date): Job => ({
  ...job,
  ...patch,
  version: job.version + 1,
  updatedAt: now,
});
