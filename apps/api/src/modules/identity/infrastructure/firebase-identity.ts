import { getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { loginEmailFor } from "@drivenet/schemas";
import { principalId, type PrincipalId } from "../../../shared/domain/ids.ts";
import { AppError } from "../../../shared/errors.ts";
import type { IdentityProvider } from "../domain/ports.ts";
import { PHONE_VERIFIED_CLAIM } from "../../../shared/auth/token-verifier.ts";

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
      const { uid } = await auth().createUser({ email: loginEmailFor(phone), password });
      // Travels inside the ID token: this login was made by us, after the number was proved (ADR-0004).
      await auth().setCustomUserClaims(uid, { [PHONE_VERIFIED_CLAIM]: true });
      return principalId(uid);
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

  async restoreLogin(id: PrincipalId, phone: string): Promise<void> {
    try {
      try {
        await auth().updateUser(id, { email: loginEmailFor(phone) });
      } catch (error) {
        if (codeOf(error) !== "auth/email-already-exists") throw error;
        // Their own number has since been registered by somebody else: park the account so the other one is freed.
        await auth().updateUser(id, { email: `released-${id}@drivenet.invalid`, disabled: true });
      }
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
