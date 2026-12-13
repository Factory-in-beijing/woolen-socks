import { err, ok, type Result } from "../../../shared/domain/result.ts";
import type { IdentityDeps } from "./deps.ts";
import { findAccount } from "./find-account.ts";
import { rejected } from "./rejections.ts";
import { checkClaim, claimTicket, parseTicket, releaseTicket, withTicket } from "./ticket.ts";

export async function resetPassword(
  deps: IdentityDeps,
  input: { ticket: string; password: string },
): Promise<Result<{ status: "ok" }>> {
  const ticket = parseTicket(input.ticket);
  const claimed = await claimTicket(deps, ticket, "reset");
  if (!claimed.ok) return claimed;

  const changed = await withTicket(deps, ticket, claimed.value, async () => {
    const account = await findAccount(deps, claimed.value.phone);
    if (!account.id || !account.profile) return false;
    await deps.identity.setPassword(account.id, input.password);
    return true;
  });
  if (!changed) {
    await releaseTicket(deps, ticket, claimed.value);
    return err(rejected("ticket", "expired"));
  }

  return deps.uow.run(async (tx) => {
    const current = await deps.verifications.get(tx, ticket.key);
    const stillValid = checkClaim(deps, current, ticket, claimed.value);
    if (!stillValid.ok) return stillValid;
    deps.verifications.save(tx, ticket.key, { ...stillValid.value, consumedAt: deps.clock.now() });
    return ok({ status: "ok" as const });
  });
}
