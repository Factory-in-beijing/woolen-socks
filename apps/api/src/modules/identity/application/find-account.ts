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
  const profile = await deps.uow.run((tx) => deps.profiles.get(tx, id));
  return profile ? { id, profile } : { id };
}
