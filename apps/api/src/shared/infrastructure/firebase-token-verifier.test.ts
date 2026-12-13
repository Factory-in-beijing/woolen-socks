import { describe, expect, it } from "vitest";
import { tokenFailure } from "./firebase-token-verifier.ts";

const sdk = (code: string, message: string) => Object.assign(new Error(message), { code });

describe("why a token could not be verified", () => {
  it("is a 401 when the token is the problem", () => {
    for (const error of [
      sdk("auth/id-token-expired", "Firebase ID token has expired."),
      sdk("auth/argument-error", "Firebase ID token has invalid signature."),
      sdk("auth/argument-error", "Decoding Firebase ID token failed."),
    ]) {
      expect(tokenFailure(error).code).toBe("unauthenticated");
    }
  });

  it("is a retryable 503 when we could not check it, so nobody is signed out by an outage", () => {
    for (const error of [
      sdk("auth/argument-error", "Error fetching public keys for Google certs: unavailable"),
      sdk("auth/argument-error", "Error while making request: getaddrinfo ENOTFOUND"),
      sdk("auth/argument-error", "Error while making request: timeout of 25000ms exceeded."),
      sdk("auth/invalid-credential", "Must initialize the app with a project ID."),
    ]) {
      expect(tokenFailure(error).code).toBe("dependency_unavailable");
    }
  });
});
