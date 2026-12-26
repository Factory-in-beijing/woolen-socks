import { createHash } from "node:crypto";
import { AppError, type FieldError } from "../errors.ts";
import type { PrincipalId } from "../domain/ids.ts";
import type { ErrorCode } from "@drivenet/schemas";

export interface IdempotencyScope {
  readonly principalId: PrincipalId;
  /** e.g. "POST /v1/bookings" — the same key on another route is a different request. */
  readonly route: string;
  readonly key: string;
}

export type StoredOutcome =
  | { readonly kind: "ok"; readonly status: number; readonly body: unknown }
  | {
      readonly kind: "app_error";
      readonly code: ErrorCode;
      readonly message: string;
      /** Clients react to these (which field, why), so a replay without them is a different answer. */
      readonly fieldErrors?: readonly FieldError[];
    };

export type BeginResult =
  | { readonly kind: "started" }
  | { readonly kind: "replay"; readonly outcome: StoredOutcome }
  | { readonly kind: "in_progress" }
  | { readonly kind: "mismatch" };

/** Port: Idempotency-Key → stored outcome. The Firestore adapter uses a create-only document per key (principle 6). */
export interface IdempotencyStore {
  begin(scope: IdempotencyScope, requestHash: string): Promise<BeginResult>;
  complete(scope: IdempotencyScope, outcome: StoredOutcome): Promise<void>;
  abandon(scope: IdempotencyScope): Promise<void>;
}

function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value !== null && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonical(v)}`).join(",")}}`;
  }
  return JSON.stringify(value) ?? "null";
}

export const hashRequest = (body: unknown): string =>
  createHash("sha256").update(canonical(body)).digest("hex");

/** Stable document id for a scope. Hashing keeps client-chosen keys out of document paths. */
export const scopeId = (s: IdempotencyScope): string =>
  createHash("sha256").update(`${s.principalId}\n${s.route}\n${s.key}`).digest("hex");

export interface IdempotentResult<T> {
  readonly status: number;
  readonly body: T;
}

/**
 * Same key + same request = same response, effect happens once (principle 6).
 *  - replay: the stored outcome is returned (expected failures are replayed as the same AppError);
 *  - same key, different payload: 422 idempotency_mismatch;
 *  - the first request still running: 409 idempotency_conflict (with Retry-After);
 *  - unexpected failures (5xx, bugs, outages) are NOT stored, so the client may retry with the same key.
 */
export async function withIdempotency<T>(
  store: IdempotencyStore,
  scope: IdempotencyScope,
  requestBody: unknown,
  run: () => Promise<IdempotentResult<T>>,
  options: { storeSuccess?: boolean; onRecordError?: (error: unknown) => void } = {},
): Promise<IdempotentResult<T>> {
  const begun = await store.begin(scope, hashRequest(requestBody));
  switch (begun.kind) {
    case "replay":
      if (begun.outcome.kind === "app_error")
        throw new AppError(
          begun.outcome.code,
          begun.outcome.message,
          begun.outcome.fieldErrors && { fieldErrors: begun.outcome.fieldErrors },
        );
      return { status: begun.outcome.status, body: begun.outcome.body as T };
    case "mismatch":
      throw new AppError(
        "idempotency_mismatch",
        "Idempotency-Key was already used with a different request",
      );
    case "in_progress":
      throw new AppError(
        "idempotency_conflict",
        "A request with this Idempotency-Key is still being processed",
      );
    case "started":
      break;
  }
  // The answer is decided by `run`: failing to note it down must not replace it. An unfinished record lapses.
  const record = async (write: () => Promise<void>) => {
    try {
      await write();
    } catch (error) {
      options.onRecordError?.(error);
    }
  };

  let result: IdempotentResult<T>;
  try {
    result = await run();
  } catch (error) {
    const final = error instanceof AppError && isFinalAnswer(error.code) ? error : undefined;
    await record(() =>
      final
        ? store.complete(scope, {
            kind: "app_error",
            code: final.code,
            message: final.message,
            ...(final.fieldErrors ? { fieldErrors: final.fieldErrors } : {}),
          })
        : store.abandon(scope),
    );
    throw error;
  }
  // A response holding a credential is not kept: the key is released and a retry runs the use case again, which
  // must then be safe to repeat.
  await record(() =>
    options.storeSuccess === false
      ? store.abandon(scope)
      : store.complete(scope, { kind: "ok", status: result.status, body: result.body }),
  );
  return result;
}

/** Only answers that would be the same on a retry are stored; outages, bugs, "still busy" and "wait" are not. */
const isFinalAnswer = (code: ErrorCode): boolean =>
  ![
    "internal_error",
    "dependency_unavailable",
    "payment_unavailable",
    "idempotency_conflict",
    "rate_limited",
  ].includes(code);
