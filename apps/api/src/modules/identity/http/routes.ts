import type { FastifyInstance, FastifyRequest } from "fastify";
import type { z } from "zod";
import {
  RegisterBodySchema,
  ResetPasswordBodySchema,
  SendCodeBodySchema,
  VerifyCodeBodySchema,
} from "@drivenet/schemas";
import { authorize, type PolicyTable } from "../../../shared/auth/policy.ts";
import { principalId } from "../../../shared/domain/ids.ts";
import { unwrap, type Result } from "../../../shared/domain/result.ts";
import { AppError } from "../../../shared/errors.ts";
import type { Authenticator } from "../../../shared/http/auth.ts";
import { readIdempotencyKey } from "../../../shared/http/idempotency-key.ts";
import { withIdempotency, type IdempotencyStore } from "../../../shared/idempotency/idempotency.ts";
import type { IdentityDeps } from "../application/deps.ts";
import { getMe } from "../application/get-me.usecase.ts";
import { register } from "../application/register.usecase.ts";
import { resetPassword } from "../application/reset-password.usecase.ts";
import { sendCode } from "../application/send-code.usecase.ts";
import { verifyCode } from "../application/verify-code.usecase.ts";

export interface IdentityHttpDeps {
  authenticator: Authenticator;
  idempotency: IdempotencyStore;
}

const policy: PolicyTable<"me.read"> = { "me.read": (ctx) => ctx.principal.kind === "user" };

export function registerIdentityRoutes(
  app: FastifyInstance,
  deps: IdentityDeps,
  http: IdentityHttpDeps,
): void {
  /** A public write, in the guide's order: idempotency key, validation, then the use case once per key. */
  const write = <S extends z.ZodType>(
    path: string,
    schema: S,
    status: number,
    run: (body: z.output<S>) => Promise<Result<unknown>>,
  ) => {
    app.post(path, async (req: FastifyRequest, reply) => {
      const key = readIdempotencyKey(req);
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) throw AppError.fromZod(parsed.error);
      const scope = {
        principalId: principalId("anonymous"),
        route: `POST ${path}`,
        key,
      };
      // The password is left out of the stored request hash: a plain hash of it could be brute-forced.
      const fingerprint = Object.fromEntries(
        Object.entries(parsed.data as object).filter(([field]) => field !== "password"),
      );
      const result = await withIdempotency(http.idempotency, scope, fingerprint, async () => ({
        status,
        body: unwrap(await run(parsed.data)),
      }));
      return reply.status(result.status).send(result.body);
    });
  };

  write("/v1/auth/codes", SendCodeBodySchema, 202, (body) => sendCode(deps, body));
  write("/v1/auth/codes/verify", VerifyCodeBodySchema, 200, (body) => verifyCode(deps, body));
  write("/v1/auth/register", RegisterBodySchema, 201, (body) => register(deps, body));
  write("/v1/auth/password", ResetPasswordBodySchema, 200, (body) => resetPassword(deps, body));

  app.get("/v1/me", async (req) => {
    const principal = await http.authenticator.principalOf(req);
    authorize(policy, { principal }, "me.read", { type: "profile" });
    // authorize() has already refused guests; this narrows the type.
    if (principal.kind !== "user") throw new AppError("unauthenticated", "Authentication required");
    return unwrap(await getMe(deps, principal.id));
  });
}
