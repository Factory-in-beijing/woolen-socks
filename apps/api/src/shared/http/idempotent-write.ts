import type { FastifyReply, FastifyRequest } from "fastify";
import type { z } from "zod";
import type { PrincipalId } from "../domain/ids.ts";
import { AppError } from "../errors.ts";
import { withIdempotency, type IdempotencyStore } from "../idempotency/idempotency.ts";
import { readIdempotencyKey } from "./idempotency-key.ts";

/** zod at the boundary (principle 19). */
export function parseBody<S extends z.ZodType>(schema: S, value: unknown): z.output<S> {
  const parsed = schema.safeParse(value);
  if (!parsed.success) throw AppError.fromZod(parsed.error);
  return parsed.data;
}

/**
 * Runs a write once per Idempotency-Key (principle 6). The key is scoped to the caller, the method and the exact
 * path, so the same key on another resource is a different request. `fingerprint` is what must match on a retry.
 */
export async function idempotentWrite(
  store: IdempotencyStore,
  req: FastifyRequest,
  reply: FastifyReply,
  write: {
    principalId: PrincipalId;
    fingerprint: unknown;
    status: number;
    run: () => Promise<unknown>;
    /** False when the response must not be stored (it holds a credential). */
    storeSuccess?: boolean;
  },
): Promise<FastifyReply> {
  const scope = {
    principalId: write.principalId,
    route: `${req.method} ${req.url.split("?")[0]}`,
    key: readIdempotencyKey(req),
  };
  const result = await withIdempotency(
    store,
    scope,
    write.fingerprint,
    async () => ({ status: write.status, body: await write.run() }),
    {
      storeSuccess: write.storeSuccess ?? true,
      onRecordError: (err) => req.log.error({ err }, "idempotency outcome was not recorded"),
    },
  );
  return reply.status(result.status).send(result.body);
}
