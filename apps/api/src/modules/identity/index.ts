// Public interface of module "identity" — the only file other modules may import (principle 3).
import type { FastifyInstance } from "fastify";
import type { JobHandlers } from "../../shared/jobs/runner.ts";
import type { IdentityDeps } from "./application/deps.ts";
import { deliverCode } from "./application/deliver-code.usecase.ts";
import { CODE_REQUESTED } from "./application/send-code.usecase.ts";
import { IDENTITY_DEFINITION } from "./definition.ts";
import { registerIdentityRoutes, type IdentityHttpDeps } from "./http/routes.ts";
import { FirebaseIdentityProvider } from "./infrastructure/firebase-identity.ts";
import { HmacCodeIssuer, type TestNumbers } from "./infrastructure/hmac-code-issuer.ts";
import { firestoreIdentityRepositories } from "./infrastructure/repositories.ts";

export const moduleId = "identity" as const;

export type IdentityOptions = Pick<
  IdentityDeps,
  "uow" | "store" | "dispatcher" | "clock" | "logger" | "sms"
> & { secret: string; testNumbers?: TestNumbers | undefined };

export interface IdentityModule {
  readonly jobHandlers: JobHandlers;
  register(app: FastifyInstance, http: IdentityHttpDeps): void;
}

export function createIdentityModule(options: IdentityOptions): IdentityModule {
  const { secret, testNumbers, ...shared } = options;
  const deps: IdentityDeps = {
    ...shared,
    ...firestoreIdentityRepositories(IDENTITY_DEFINITION.retentionHours),
    identity: new FirebaseIdentityProvider(),
    codes: new HmacCodeIssuer(secret, testNumbers),
    rules: IDENTITY_DEFINITION,
  };
  return {
    jobHandlers: { [CODE_REQUESTED]: deliverCode(deps) },
    register: (app, http) => registerIdentityRoutes(app, deps, http),
  };
}
