import { err, ok, type Result } from "../../../shared/domain/result.ts";
import type { IdentityDeps } from "./deps.ts";
import { findAccount } from "./find-account.ts";
import { rejected } from "./rejections.ts";
import { checkTicket, parseTicket, readTicket } from "./ticket.ts";

export async function resetPassword(
  deps: IdentityDeps,
  input: { ticket: string; password: string },
): Promise<Result<{ status: "ok" }>> {
  const ticket = parseTicket(input.ticket);
  const verified = await readTicket(deps, ticket, "reset");
  if (!verified.ok) return verified;
  const account = await findAccount(deps, verified.value.phone);
  if (!account.id || !account.profile) return err(rejected("ticket", "expired"));
  await deps.identity.setPassword(account.id, input.password);
  return deps.uow.run(async (tx) => {
    const current = await deps.verifications.get(tx, ticket.key);
    const stillValid = checkTicket(deps, current, ticket, "reset");
    if (!stillValid.ok) return stillValid;
    deps.verifications.save(tx, ticket.key, { ...stillValid.value, consumedAt: deps.clock.now() });
    return ok({ status: "ok" as const });
  });
}
