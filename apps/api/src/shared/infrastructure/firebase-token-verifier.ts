import { getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { AppError } from "../errors.ts";
import { PHONE_VERIFIED_CLAIM, type TokenVerifier } from "../auth/token-verifier.ts";

/** The SDK reports a key outage with the same code as a forged token; only the message tells them apart. */
const COULD_NOT_CHECK = /fetching public keys|making request/i;

/** One answer for a bad token (no reason leaks); a different one when we could not check it at all. */
export function tokenFailure(error: unknown): AppError {
  const { code, message = "" } = error as { code?: string; message?: string };
  if (code === "auth/invalid-credential" || COULD_NOT_CHECK.test(message)) {
    return new AppError("dependency_unavailable", "Sign-in cannot be checked right now", {
      cause: error,
    });
  }
  return new AppError("unauthenticated", "Authentication required");
}

/** Firebase Auth adapter for the TokenVerifier port. */
export class FirebaseTokenVerifier implements TokenVerifier {
  async verify(idToken: string) {
    try {
      const decoded = await getAuth(getApps()[0] ?? initializeApp()).verifyIdToken(idToken);
      return { uid: decoded.uid, phoneVerified: decoded[PHONE_VERIFIED_CLAIM] === true };
    } catch (error) {
      throw tokenFailure(error);
    }
  }
}
