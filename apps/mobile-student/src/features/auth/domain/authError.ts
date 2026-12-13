import type { ApiError } from "@drivenet/api-client";
import { messages } from "@drivenet/i18n";
import { strings } from "../strings";

const t = strings.errors;

/** `path:message` of a server rejection → what to tell the student (principle 13: react to codes). */
const REJECTIONS: Readonly<Record<string, string>> = {
  "code:incorrect": t.codeIncorrect,
  "challenge:expired": t.codeExpired,
  "challenge:locked": t.codeLocked,
  "ticket:expired": t.startAgain,
  "phone:already_registered": t.alreadyRegistered,
};

export function apiErrorMessage(error: ApiError): string {
  const [first] = error.problem.errors ?? [];
  const specific = first && REJECTIONS[`${first.path}:${first.message}`];
  return specific ?? messages.errors[error.problem.code];
}

/** Errors of the sign-in SDK. A wrong number and a wrong password get the same answer. */
const SIGN_IN_ERRORS: Readonly<Record<string, string>> = {
  "auth/invalid-credential": t.wrongLogin,
  "auth/user-not-found": t.wrongLogin,
  "auth/wrong-password": t.wrongLogin,
  "auth/too-many-requests": messages.errors.rate_limited,
  "auth/network-request-failed": messages.errors.dependency_unavailable,
};

export const signInErrorMessage = (code: string): string | undefined => SIGN_IN_ERRORS[code];
