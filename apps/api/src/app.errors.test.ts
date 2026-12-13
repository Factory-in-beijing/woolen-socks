import { describe, expect, it } from "vitest";
import { buildApp } from "./app.ts";
import { fixedClock } from "./shared/clock.ts";
import { createLogger } from "./shared/logger.ts";

async function answerTo(thrown: unknown) {
  const app = buildApp({
    clock: fixedClock("2027-01-01T00:00:00Z"),
    logger: createLogger({ level: "silent" }),
  });
  app.get("/boom", async () => {
    throw thrown;
  });
  return (await app.inject({ url: "/boom" })).json();
}

/** What the Firestore client throws: an Error carrying a gRPC status number. */
const grpc = (code: number) => Object.assign(new Error("grpc"), { code });

describe("errors that are not AppErrors", () => {
  it("says a busy or unreachable database is worth retrying", async () => {
    for (const code of [4, 8, 10, 14]) {
      expect(await answerTo(grpc(code))).toMatchObject({
        status: 503,
        code: "dependency_unavailable",
        retryable: true,
      });
    }
  });

  it("keeps everything else an internal error", async () => {
    for (const thrown of [grpc(5), grpc(9), new Error("bug")]) {
      expect(await answerTo(thrown)).toMatchObject({ status: 500, code: "internal_error" });
    }
  });
});
