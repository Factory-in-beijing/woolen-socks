import { describe, expect, it } from "vitest";
import { toApiError } from "@drivenet/api-client";
import { apiFailure } from "./apiFailure";

describe("a failed call", () => {
  it("keeps the server's own explanation", () => {
    const problem = {
      type: "about:blank",
      title: "Rate limited",
      status: 429,
      code: "rate_limited",
      traceId: "t-1",
      retryable: false,
    };
    expect(toApiError(apiFailure(problem, 429)).problem.code).toBe("rate_limited");
  });

  it("treats a bare answer from the platform in front of us as worth retrying", () => {
    for (const status of [429, 500, 502, 503, 504]) {
      const error = toApiError(apiFailure("Service Unavailable", status));
      expect(error.problem).toMatchObject({ code: "dependency_unavailable", retryable: true });
    }
  });

  it("does not retry an answer that will not change", () => {
    expect(toApiError(apiFailure("", 404)).problem.retryable).toBe(false);
  });
});
