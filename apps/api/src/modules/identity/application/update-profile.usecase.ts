import type { UpdateProfileBody } from "@drivenet/schemas";
import type { PrincipalId } from "../../../shared/domain/ids.ts";
import { err, ok, type Result } from "../../../shared/domain/result.ts";
import { AppError } from "../../../shared/errors.ts";
import type { Profile } from "../domain/ports.ts";
import type { IdentityDeps } from "./deps.ts";

export async function updateProfile(
  deps: IdentityDeps,
  id: PrincipalId,
  changes: UpdateProfileBody,
): Promise<Result<Profile>> {
  return deps.uow.run(async (tx) => {
    const current = await deps.profiles.get(tx, id);
    if (!current) return err(new AppError("not_found", "Account not found"));
    const next: Profile = {
      phone: current.phone,
      fullName: changes.fullName ?? current.fullName,
      email: changes.email ?? current.email,
    };
    deps.profiles.update(tx, id, next, deps.clock.now());
    return ok(next);
  });
}
