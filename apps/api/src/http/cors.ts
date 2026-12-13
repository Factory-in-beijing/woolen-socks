import type { FastifyInstance } from "fastify";

const ALLOWED_HEADERS = "Authorization, Content-Type, Idempotency-Key, X-Trace-Id, X-Workspace-Id";
const ALLOWED_METHODS = "GET, POST, PUT, PATCH, DELETE";

/**
 * Browsers only: lets the listed web origins call the API. Phones send no Origin. Nothing is allowed by default, and
 * no cookies are involved (the token travels in the Authorization header).
 */
export function registerCors(app: FastifyInstance, origins: ReadonlySet<string>): void {
  app.addHook("onRequest", async (req, reply) => {
    const origin = req.headers.origin;
    if (!origin || !origins.has(origin)) return;
    reply.header("access-control-allow-origin", origin);
    reply.header("access-control-expose-headers", "x-trace-id");
    reply.header("vary", "origin");
    if (req.method !== "OPTIONS") return;
    reply.header("access-control-allow-headers", ALLOWED_HEADERS);
    reply.header("access-control-allow-methods", ALLOWED_METHODS);
    return reply.status(204).send();
  });
}
