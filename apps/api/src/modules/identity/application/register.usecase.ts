import { err, ok, type Result } from "../../../shared/domain/result.ts";
import type { Profile } from "../domain/ports.ts";
import type { IdentityDeps } from "./deps.ts";
import { findAccount } from "./find-account.ts";
import { rejected } from "./rejections.ts";
import { checkTicket, parseTicket, readTicket } from "./ticket.ts";

export async function register(
  deps: IdentityDeps,
  input: { ticket: string; password: string; fullName: string; email: string },
): Promise<Result<Profile>> {
  const ticket = parseTicket(input.ticket);
  const verified = await readTicket(deps, ticket, "signup");
  if (!verified.ok) return verified;
  const { phone } = verified.value;

  const existing = await findAccount(deps, phone);
  if (existing.profile) return err(rejected("phone", "already_registered"));
  // A user without a profile is left over from a failed attempt, or was made by calling the provider directly.
  // Replace it, so that nobody else's session or password survives on the new account.
  if (existing.id) await deps.identity.remove(existing.id);
  const id = await deps.identity.create(phone, input.password);

  const profile: Profile = { phone, fullName: input.fullName, email: input.email };
  return deps.uow.run(async (tx) => {
    const current = await deps.verifications.get(tx, ticket.key);
    const stillValid = checkTicket(deps, current, ticket, "signup");
    if (!stillValid.ok) return stillValid;
    const now = deps.clock.now();
    deps.profiles.create(tx, id, profile, now);
    deps.verifications.save(tx, ticket.key, { ...stillValid.value, consumedAt: now });
    return ok(profile);
  });
}
