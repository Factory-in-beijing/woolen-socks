import { parseProblem } from "@drivenet/api-client";

/**
 * What to throw for a failed call. Our API answers with problem+json. Cloud Run, in front of it, answers in plain
 * text when it is overloaded or restarting, and that is as worth retrying as a lost connection.
 */
export function apiFailure(body: unknown, status: number): unknown {
  if (parseProblem(body)) return body;
  if (status === 429 || status >= 500) return new TypeError(`The server answered ${status}`);
  return body;
}
