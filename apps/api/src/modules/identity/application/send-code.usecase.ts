import { err, ok, type Result } from "../../../shared/domain/result.ts";
import { AppError } from "../../../shared/errors.ts";
import { runWithJobs } from "../../../shared/jobs/runner.ts";
import { nextSend, type Purpose } from "../domain/verification.ts";
import type { IdentityDeps } from "./deps.ts";

/** Event name of the outbox job (guide §5: `{ id, type, version, occurredAt, aggregateId, payload }`). */
export const CODE_REQUESTED = "identity.code_requested";

export async function sendCode(
  deps: IdentityDeps,
  input: { phone: string; purpose: Purpose },
): Promise<Result<{ resendAfterSeconds: number; expiresInSeconds: number }>> {
  if (!deps.sms.canDeliver(input.phone)) {
    return err(new AppError("dependency_unavailable", "Text messages are not available"));
  }
  const key = deps.codes.keyFor(input.phone);
  const failed = await runWithJobs(deps, async (tx, enqueue) => {
    const previous = await deps.verifications.get(tx, key);
    const next = nextSend(previous, input.phone, input.purpose, deps.clock.now(), deps.rules);
    if (!next.ok) return next;
    deps.verifications.save(tx, key, next.value);
    // No phone number and no code in the job: the handler looks them up (principle 15).
    const sentAt = next.value.sentAt.getTime();
    enqueue({
      id: `${CODE_REQUESTED}:${key}:${sentAt}`,
      type: CODE_REQUESTED,
      payload: { version: 1, aggregateId: key, sentAt },
    });
    return undefined;
  });
  if (failed) return failed;
  return ok({
    resendAfterSeconds: deps.rules.resendAfterSeconds,
    expiresInSeconds: deps.rules.codeTtlSeconds,
  });
}
