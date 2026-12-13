import type { FastifyInstance, FastifyRequest } from "fastify";
import type { z } from "zod";
import {
  RegisterBodySchema,
  ResetPasswordBodySchema,
  UpdateProfileBodySchema,
  SendCodeBodySchema,
  VerifyCodeBodySchema,
} from "@drivenet/schemas";
import { authorize, type PolicyTable, type Rule } from "../../../shared/auth/policy.ts";
import { principalId } from "../../../shared/domain/ids.ts";
import { unwrap, type Result } from "../../../shared/domain/result.ts";
import { AppError } from "../../../shared/errors.ts";
import type { Authenticator } from "../../../shared/http/auth.ts";
import { readIdempotencyKey } from "../../../shared/http/idempotency-key.ts";
import type { IdempotencyStore } from "../../../shared/idempotency/idempotency.ts";
import { idempotentWrite, parseBody } from "../../../shared/http/idempotent-write.ts";
import type { IdentityDeps } from "../application/deps.ts";
import { getMe } from "../application/get-me.usecase.ts";
import { register } from "../application/register.usecase.ts";
import { resetPassword } from "../application/reset-password.usecase.ts";
import { sendCode } from "../application/send-code.usecase.ts";
import { updateProfile } from "../application/update-profile.usecase.ts";
import { verifyCode } from "../application/verify-code.usecase.ts";

export interface IdentityHttpDeps {
  authenticator: Authenticator;
  idempotency: IdempotencyStore;
}

const signedIn: Rule = (ctx) => ctx.principal.kind === "user";
const policy: PolicyTable<"me.read" | "me.update"> = { "me.read": signedIn, "me.update": signedIn };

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
    options: { storeSuccess?: boolean } = {},
  ) => {
    app.post(path, async (req, reply) => {
      readIdempotencyKey(req);
      const body = parseBody(schema, req.body);
      // The password is left out of the stored request hash: a plain hash of it could be brute-forced.
      const fingerprint = Object.fromEntries(
        Object.entries(body as object).filter(([field]) => field !== "password"),
      );
      return idempotentWrite(http.idempotency, req, reply, {
        principalId: principalId("anonymous"),
        fingerprint,
        status,
        run: async () => unwrap(await run(body)),
        ...options,
      });
    });
  };

  write("/v1/auth/codes", SendCodeBodySchema, 202, (body) => sendCode(deps, body));
  // The answer holds the ticket, a short-lived credential: it is not stored. Verifying again gives the same ticket.
  write("/v1/auth/codes/verify", VerifyCodeBodySchema, 200, (body) => verifyCode(deps, body), {
    storeSuccess: false,
  });
  write("/v1/auth/register", RegisterBodySchema, 201, (body) => register(deps, body));
  write("/v1/auth/password", ResetPasswordBodySchema, 200, (body) => resetPassword(deps, body));

  /** The signed-in student, or 401. */
  const student = async (req: FastifyRequest, action: "me.read" | "me.update") => {
    const principal = await http.authenticator.principalOf(req);
    authorize(policy, { principal }, action, { type: "profile" });
    // authorize() has already refused guests; this narrows the type.
    if (principal.kind !== "user") throw new AppError("unauthenticated", "Authentication required");
    return principal.id;
  };

  app.get("/v1/me", async (req) => unwrap(await getMe(deps, await student(req, "me.read"))));

  app.patch("/v1/me", async (req, reply) => {
    const id = await student(req, "me.update");
    readIdempotencyKey(req);
    const body = parseBody(UpdateProfileBodySchema, req.body);
    return idempotentWrite(http.idempotency, req, reply, {
      principalId: id,
      fingerprint: body,
      status: 200,
      run: async () => unwrap(await updateProfile(deps, id, body)),
    });
  });
}
