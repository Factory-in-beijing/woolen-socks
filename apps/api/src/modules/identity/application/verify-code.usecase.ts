import { err, ok, type Result } from "../../../shared/domain/result.ts";
import { checkCode, type Purpose } from "../domain/verification.ts";
import type { IdentityDeps } from "./deps.ts";
import { findAccount } from "./find-account.ts";
import { rejected } from "./rejections.ts";

export async function verifyCode(
  deps: IdentityDeps,
  input: { phone: string; purpose: Purpose; code: string },
): Promise<Result<{ accountExists: boolean; ticket?: string }>> {
  const key = deps.codes.keyFor(input.phone);
  // A wrong attempt must be committed too, so the transaction returns the outcome instead of failing.
  const check = await deps.uow.run(async (tx) => {
    const current = await deps.verifications.get(tx, key);
    const matches = !!current && deps.codes.codeMatches(input.phone, current.sentAt, input.code);
    const result = checkCode(current, input.purpose, matches, deps.clock.now(), deps.rules);
    if ("next" in result) deps.verifications.save(tx, key, result.next);
    return result;
  });
  if (check.outcome === "incorrect") return err(rejected("code", "incorrect"));
  if (check.outcome !== "ok") return err(rejected("challenge", check.outcome));

  const accountExists = (await findAccount(deps, input.phone)).profile !== undefined;
  // Told only to someone who has just proved they own the number. Sign-up needs no account, reset needs one.
  if (accountExists !== (input.purpose === "reset")) return ok({ accountExists });
  const mac = deps.codes.ticket(key, check.next.sentAt, input.purpose);
  return ok({ accountExists, ticket: `${key}.${mac}` });
}
