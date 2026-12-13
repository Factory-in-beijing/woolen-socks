import { err, ok, type Result } from "../../../shared/domain/result.ts";
import type { Profile } from "../domain/ports.ts";
import type { IdentityDeps } from "./deps.ts";
import { findAccount } from "./find-account.ts";
import { rejected } from "./rejections.ts";
import { checkClaim, claimTicket, parseTicket, releaseTicket, withTicket } from "./ticket.ts";

export async function register(
  deps: IdentityDeps,
  input: { ticket: string; password: string; fullName: string; email: string },
): Promise<Result<Profile>> {
  const ticket = parseTicket(input.ticket);
  const claimed = await claimTicket(deps, ticket, "signup");
  if (!claimed.ok) return claimed;
  const { phone } = claimed.value;

  const id = await withTicket(deps, ticket, claimed.value, async () => {
    const existing = await findAccount(deps, phone);
    if (existing.profile) return undefined;
    // A user without a profile is left over from a failed attempt, or was made by calling the provider directly.
    // Replace it, so that nobody else's session or password survives on the new account.
    if (existing.id) await deps.identity.remove(existing.id);
    return deps.identity.create(phone, input.password);
  });
  if (!id) {
    await releaseTicket(deps, ticket, claimed.value);
    return err(rejected("phone", "already_registered"));
  }

  const profile: Profile = { phone, fullName: input.fullName, email: input.email };
  return deps.uow.run(async (tx) => {
    const current = await deps.verifications.get(tx, ticket.key);
    const stillValid = checkClaim(deps, current, ticket, claimed.value);
    if (!stillValid.ok) return stillValid;
    const now = deps.clock.now();
    deps.profiles.create(tx, id, profile, now);
    deps.verifications.save(tx, ticket.key, { ...stillValid.value, consumedAt: now });
    return ok(profile);
  });
}
