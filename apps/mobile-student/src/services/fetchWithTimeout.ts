/**
 * A request never hangs a button forever (principle 22). A timeout looks like any network failure (TypeError), so it
 * is retryable and the retry keeps its Idempotency-Key: the server may already have done the work.
 */
export function withTimeout(
  send: (request: Request, init: RequestInit) => Promise<Response>,
  timeoutMs: number,
): (request: Request) => Promise<Response> {
  return async (request) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await send(request, { signal: controller.signal });
    } catch (error) {
      if (controller.signal.aborted) throw new TypeError("Request timed out", { cause: error });
      throw error;
    } finally {
      clearTimeout(timer);
    }
  };
}
