import { useRef, useState } from "react";
import { newIdempotencyKey, toApiError } from "@drivenet/api-client";
import { apiErrorMessage, signInErrorMessage } from "../domain/authError";

/**
 * One form action. A second tap while it runs is ignored. A retry of the same input keeps its Idempotency-Key,
 * so a lost response cannot do the thing twice; new input, or an answered request, gets a new key.
 */
export function useSubmit<Input>(run: (input: Input, key: string) => Promise<void>) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const busy = useRef(false);
  const attempt = useRef<{ input: string; key: string } | null>(null);

  const submit = async (input: Input) => {
    if (busy.current) return;
    busy.current = true;
    setPending(true);
    setError(null);
    const serialized = JSON.stringify(input);
    if (attempt.current?.input !== serialized) {
      attempt.current = { input: serialized, key: newIdempotencyKey() };
    }
    try {
      await run(input, attempt.current.key);
      attempt.current = null;
    } catch (cause) {
      const code = (cause as { code?: unknown } | null)?.code;
      const signInMessage = typeof code === "string" ? signInErrorMessage(code) : undefined;
      const apiError = toApiError(cause);
      // A conflict means the first try may still be running: the same key will then collect its answer.
      const { retryable, code: apiCode } = apiError.problem;
      if (!retryable && apiCode !== "idempotency_conflict") attempt.current = null;
      setError(signInMessage ?? apiErrorMessage(apiError));
    } finally {
      busy.current = false;
      setPending(false);
    }
  };

  return { submit, pending, error, clearError: () => setError(null) };
}
