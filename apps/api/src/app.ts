import Fastify, {
  LogController,
  type FastifyBaseLogger,
  type FastifyError,
  type FastifyInstance,
  type FastifyReply,
} from "fastify";
import { registerCompression } from "./http/compress.ts";
import { registerCors } from "./http/cors.ts";
import { registerHealth } from "./http/health.ts";
import { registerInternalJobs, type InternalJobsDeps } from "./http/internal-jobs.ts";
import type { IdentityModule } from "./modules/identity/index.ts";
import type { LearningModule } from "./modules/learning/index.ts";
import type { Authenticator } from "./shared/http/auth.ts";
import type { IdempotencyStore } from "./shared/idempotency/idempotency.ts";
import type { Clock } from "./shared/clock.ts";
import { AppError, toProblem } from "./shared/errors.ts";
import type { Logger } from "./shared/logger.ts";
import { resolveTraceId } from "./shared/trace.ts";

export interface AppDeps {
  clock: Clock;
  logger: Logger;
  /** Web origins that may call the API from a browser. */
  corsOrigins?: readonly string[];
  /** Present only when Cloud Tasks / Scheduler are configured (not in local dev). */
  internalJobs?: InternalJobsDeps;
  auth?: { identity: IdentityModule; authenticator: Authenticator; idempotency: IdempotencyStore };
  learning?: {
    module: LearningModule;
    authenticator: Authenticator;
    idempotency: IdempotencyStore;
  };
}

/** Every body this API takes is a short form. Operational limit (working assumption), far below Fastify's 1 MB. */
const BODY_LIMIT_BYTES = 32 * 1024;

/** When to ask again about a request that is still running. Operational hint (working assumption). */
const IN_PROGRESS_RETRY_SECONDS = 1;

/** gRPC statuses of a database that is busy or briefly unreachable: deadline, exhausted, aborted, unavailable. */
const TRANSIENT_STORE_CODES = new Set<unknown>([4, 8, 10, 14]);

/** Those are worth retrying, so they must not reach the client as a bug. */
const classify = (error: unknown): unknown =>
  TRANSIENT_STORE_CODES.has((error as { code?: unknown } | null)?.code)
    ? new AppError("dependency_unavailable", "The service is busy, try again", { cause: error })
    : error;

/** Builds the single Cloud Run service. Modules register their routes here; dependencies arrive through `deps` (principle 20). */
export function buildApp(deps: AppDeps): FastifyInstance {
  const logger: FastifyBaseLogger = deps.logger;
  const app = Fastify({
    loggerInstance: logger,
    bodyLimit: BODY_LIMIT_BYTES,
    genReqId: (req) => resolveTraceId(req.headers["x-trace-id"]),
    logController: new LogController({ requestIdLogLabel: "traceId" }),
  });

  app.addHook("onRequest", async (req, reply) => {
    reply.header("x-trace-id", req.id);
  });
  registerCors(app, new Set(deps.corsOrigins));
  registerCompression(app);

  const sendProblem = (error: unknown, traceId: string, reply: FastifyReply) => {
    const problem = toProblem(error, traceId);
    if (problem.code === "idempotency_conflict") {
      reply.header("retry-after", IN_PROGRESS_RETRY_SECONDS);
    }
    return reply.status(problem.status).type("application/problem+json").send(problem);
  };

  app.setNotFoundHandler((req, reply) =>
    sendProblem(new AppError("not_found", "Route not found"), req.id, reply),
  );

  app.setErrorHandler((thrown: unknown, req, reply) => {
    const error = classify(thrown);
    if (error instanceof AppError) {
      // Expected failures are warnings; a failing dependency is an error and keeps its cause (principle 23).
      if (toProblem(error, req.id).status >= 500) {
        req.log.error({ errorCode: error.code, err: error.cause }, "request failed");
      } else {
        req.log.warn({ errorCode: error.code }, "request failed");
      }
      return sendProblem(error, req.id, reply);
    }
    const status = (error as Partial<FastifyError>).statusCode;
    if (status !== undefined && status >= 400 && status < 500) {
      // Framework-level client errors (malformed JSON, oversized or unsupported body).
      return sendProblem(new AppError("validation_failed", "Malformed request"), req.id, reply);
    }
    req.log.error({ err: error }, "unexpected error");
    return sendProblem(error, req.id, reply);
  });

  registerHealth(app);
  deps.auth?.identity.register(app, deps.auth);
  deps.learning?.module.register(app, deps.learning);
  if (deps.internalJobs) registerInternalJobs(app, deps.internalJobs);
  return app;
}
