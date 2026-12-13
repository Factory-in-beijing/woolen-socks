import { describe, expect, it } from "vitest";
import { buildApp } from "../app.ts";
import { systemClock } from "../shared/clock.ts";
import { createLogger } from "../shared/logger.ts";

const app = buildApp({
  clock: systemClock,
  logger: createLogger({ level: "silent" }),
  corsOrigins: ["http://localhost:8090"],
});
const preflight = (origin: string) =>
  app.inject({ method: "OPTIONS", url: "/v1/auth/codes", headers: { origin } });

describe("browser access", () => {
  it("allows a listed origin only", async () => {
    const allowed = await preflight("http://localhost:8090");
    expect(allowed.statusCode).toBe(204);
    expect(allowed.headers["access-control-allow-origin"]).toBe("http://localhost:8090");
    const other = await preflight("https://example.com");
    expect(other.headers["access-control-allow-origin"]).toBeUndefined();
  });
});
