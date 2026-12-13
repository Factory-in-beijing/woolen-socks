import { randomBytes } from "node:crypto";
import { CloudTasksClient } from "@google-cloud/tasks";
import type { Env } from "./config.ts";
import type { InternalJobsDeps } from "./http/internal-jobs.ts";
import { createIdentityModule, type IdentityModule } from "./modules/identity/index.ts";
import {
  createLearningModule,
  sampleCatalog,
  type LearningModule,
} from "./modules/learning/index.ts";
import { TestNumbersSmsSender } from "./modules/notifications/index.ts";
import type { Authenticator } from "./shared/http/auth.ts";
import { createAuthenticator } from "./shared/http/auth.ts";
import type { MembershipReader } from "./shared/auth/workspace.ts";
import { denyAllMemberships } from "./shared/auth/workspace.ts";
import type { Clock } from "./shared/clock.ts";
import type { UnitOfWork } from "./shared/domain/tx.ts";
import { CloudTasksDispatcher } from "./shared/infrastructure/cloud-tasks-dispatcher.ts";
import { firestore } from "./shared/infrastructure/firebase.ts";
import { FirebaseTokenVerifier } from "./shared/infrastructure/firebase-token-verifier.ts";
import { FirestoreIdempotencyStore } from "./shared/infrastructure/firestore-idempotency-store.ts";
import { FirestoreJobStore } from "./shared/infrastructure/firestore-job-store.ts";
import { FirestoreUnitOfWork } from "./shared/infrastructure/firestore-uow.ts";
import { GoogleOidcVerifier } from "./shared/infrastructure/google-oidc-verifier.ts";
import type { IdempotencyStore } from "./shared/idempotency/idempotency.ts";
import type { JobDispatcher, JobStore } from "./shared/jobs/ports.ts";
import { InlineJobDispatcher } from "./shared/jobs/inline-dispatcher.ts";
import type { JobHandler, RunnerDeps } from "./shared/jobs/runner.ts";
import type { Logger } from "./shared/logger.ts";

/** Everything modules need from the outside world, assembled once at the edge (principle 20: effects at the edge). */
export interface Platform {
  clock: Clock;
  uow: UnitOfWork;
  jobStore: JobStore;
  jobDispatcher: JobDispatcher | undefined;
  idempotency: IdempotencyStore;
  authenticator: Authenticator;
  /** M1 replaces this with the memberships repository. Until then nobody belongs to any workspace (default-deny). */
  memberships: MembershipReader;
  internalJobs: InternalJobsDeps | undefined;
  /** Absent when OTP_SECRET is not configured: the auth routes are then not mounted. */
  identity: IdentityModule | undefined;
  /** Absent while there is no question bank: the theory routes are then not mounted. */
  learning: LearningModule | undefined;
}

export function createPlatform(env: Env, clock: Clock, logger: Logger): Platform {
  const db = firestore();
  const uow = new FirestoreUnitOfWork(db);
  const jobStore = new FirestoreJobStore(db);

  // Filled by the modules below; the runner reads it when a job arrives.
  const handlers: Record<string, JobHandler> = {};
  let jobDispatcher: JobDispatcher | undefined;
  let internalJobs: InternalJobsDeps | undefined;
  if (env.SERVICE_URL && env.TASKS_QUEUE_PATH && env.TASKS_INVOKER_SA) {
    const tasks = new CloudTasksClient();
    jobDispatcher = new CloudTasksDispatcher(
      { createTask: (request, options) => tasks.createTask(request, options) },
      {
        queuePath: env.TASKS_QUEUE_PATH,
        serviceUrl: env.SERVICE_URL,
        invokerServiceAccount: env.TASKS_INVOKER_SA,
        timeoutMs: env.TASKS_TIMEOUT_MS,
      },
      () => clock.now(),
    );
    internalJobs = {
      verifier: new GoogleOidcVerifier(env.SERVICE_URL, [env.TASKS_INVOKER_SA]),
      runner: {
        uow,
        store: jobStore,
        dispatcher: jobDispatcher,
        clock,
        logger,
        handlers,
        maxAttempts: env.JOB_MAX_ATTEMPTS,
        leaseMs: env.JOB_LEASE_SECONDS * 1000,
      },
      sweep: {
        olderThanMs: env.JOB_SWEEP_AFTER_SECONDS * 1000,
        abandonedAfterMs: env.JOB_ABANDONED_AFTER_SECONDS * 1000,
        limit: env.JOB_SWEEP_LIMIT,
      },
    };
  } else {
    logger.warn("Cloud Tasks is not configured: /internal/jobs is not mounted (local development)");
  }

  // Local development has no Cloud Tasks: jobs run in this process.
  const local = env.FIRESTORE_EMULATOR_HOST !== undefined;
  if (!jobDispatcher && (local || env.JOBS_INLINE)) {
    const inline = new InlineJobDispatcher();
    const runner: RunnerDeps = {
      uow,
      store: jobStore,
      dispatcher: inline,
      clock,
      logger,
      handlers,
      maxAttempts: env.JOB_MAX_ATTEMPTS,
      leaseMs: env.JOB_LEASE_SECONDS * 1000,
    };
    inline.runner = runner;
    jobDispatcher = inline;
  }

  let identity: IdentityModule | undefined;
  const secret = env.OTP_SECRET ?? (local ? randomBytes(32).toString("hex") : undefined);
  if (secret && jobDispatcher) {
    const testPhones = new Set(env.OTP_TEST_PHONES?.split(",").map((p) => p.trim()) ?? []);
    identity = createIdentityModule({
      uow,
      store: jobStore,
      dispatcher: jobDispatcher,
      clock,
      logger,
      sms: new TestNumbersSmsSender(testPhones),
      secret,
      testNumbers: env.OTP_TEST_CODE ? { phones: testPhones, code: env.OTP_TEST_CODE } : undefined,
    });
    Object.assign(handlers, identity.jobHandlers);
  } else {
    logger.warn("Sign-in is not configured (OTP_SECRET, job queue): /v1/auth is not mounted");
  }

  // Until the real bank exists the only catalogue is the placeholder one.
  const learning =
    local || env.LEARNING_SAMPLE_CONTENT
      ? createLearningModule({ uow, clock, catalog: sampleCatalog() })
      : undefined;

  return {
    identity,
    learning,
    clock,
    uow,
    jobStore,
    jobDispatcher,
    idempotency: new FirestoreIdempotencyStore(
      db,
      clock,
      env.IDEMPOTENCY_TTL_HOURS * 3_600_000,
      env.IDEMPOTENCY_LEASE_SECONDS * 1000,
    ),
    authenticator: createAuthenticator(new FirebaseTokenVerifier()),
    memberships: denyAllMemberships,
    internalJobs,
  };
}
