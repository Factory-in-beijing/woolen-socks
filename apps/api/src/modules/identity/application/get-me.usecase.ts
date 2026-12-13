import type { PrincipalId } from "../../../shared/domain/ids.ts";
import { err, ok, type Result } from "../../../shared/domain/result.ts";
import { AppError } from "../../../shared/errors.ts";
import type { Profile } from "../domain/ports.ts";
import type { IdentityDeps } from "./deps.ts";

export async function getMe(deps: IdentityDeps, id: PrincipalId): Promise<Result<Profile>> {
  const profile = await deps.uow.read((tx) => deps.profiles.get(tx, id));
  return profile ? ok(profile) : err(new AppError("not_found", "Account not found"));
}
