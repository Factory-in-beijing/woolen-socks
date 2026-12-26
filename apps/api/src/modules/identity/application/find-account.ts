import type { PrincipalId } from "../../../shared/domain/ids.ts";
import type { Profile } from "../domain/ports.ts";
import type { IdentityDeps } from "./deps.ts";

/** An account exists only when there is a profile: a bare identity-provider user is not one. */
export async function findAccount(
  deps: IdentityDeps,
  phone: string,
): Promise<{ id?: PrincipalId; profile?: Profile }> {
  const id = await deps.identity.findByPhone(phone);
  if (!id) return {};
  const profile = await deps.uow.read((tx) => deps.profiles.get(tx, id));
  if (!profile) return { id };
  if (profile.phone === phone) return { id, profile };
  // The provider lets a signed-in user change their own login address. An account must not take over another
  // number that way: give the address back, so the number is free again.
  await deps.identity.restoreLogin(id, profile.phone);
  return {};
}
