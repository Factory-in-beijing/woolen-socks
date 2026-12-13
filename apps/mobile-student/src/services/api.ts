import { createApiClient } from "@drivenet/api-client";
import { config } from "./config";
import { withTimeout } from "./fetchWithTimeout";
import { idToken } from "./session";

/** The one way the app talks to the server: the generated, typed client (principles 1, 4). */
export const api = createApiClient({
  baseUrl: config.apiBaseUrl,
  getToken: idToken,
  fetch: withTimeout(fetch, config.requestTimeoutMs),
});
