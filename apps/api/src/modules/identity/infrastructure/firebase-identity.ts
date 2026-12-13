import { getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { loginEmailFor } from "@drivenet/schemas";
import { principalId, type PrincipalId } from "../../../shared/domain/ids.ts";
import { AppError } from "../../../shared/errors.ts";
import type { IdentityProvider } from "../domain/ports.ts";

const auth = () => getAuth(getApps()[0] ?? initializeApp());

const codeOf = (error: unknown): string => (error as { code?: string }).code ?? "";

/** Any provider failure becomes a retryable 503; its message may contain the address, so only the code is kept. */
const unavailable = (error: unknown) =>
  new AppError("dependency_unavailable", "Sign-in service is unavailable", {
    cause: new Error(codeOf(error) || "identity provider error"),
  });

export class FirebaseIdentityProvider implements IdentityProvider {
  async findByPhone(phone: string): Promise<PrincipalId | undefined> {
    try {
      return principalId((await auth().getUserByEmail(loginEmailFor(phone))).uid);
    } catch (error) {
      if (codeOf(error) === "auth/user-not-found") return undefined;
      throw unavailable(error);
    }
  }

  async create(phone: string, password: string): Promise<PrincipalId> {
    try {
      return principalId((await auth().createUser({ email: loginEmailFor(phone), password })).uid);
    } catch (error) {
      throw unavailable(error);
    }
  }

  async setPassword(id: PrincipalId, password: string): Promise<void> {
    try {
      await auth().updateUser(id, { password });
      await auth().revokeRefreshTokens(id);
    } catch (error) {
      throw unavailable(error);
    }
  }

  async remove(id: PrincipalId): Promise<void> {
    try {
      await auth().deleteUser(id);
    } catch (error) {
      if (codeOf(error) !== "auth/user-not-found") throw unavailable(error);
    }
  }
}
