import { describe, expect, it } from "vitest";
import { ApiError } from "@drivenet/api-client";
import { apiErrorMessage, signInErrorMessage } from "./authError";

const error = (path: string, message: string) =>
  new ApiError({
    type: "about:blank",
    title: "Validation failed",
    status: 400,
    code: "validation_failed",
    traceId: "t",
    retryable: false,
    errors: [{ path, message }],
  });

describe("auth error texts", () => {
  it("names the problem the student can fix", () => {
    expect(apiErrorMessage(error("code", "incorrect"))).toContain("code");
    expect(apiErrorMessage(error("other", "thing"))).toContain("check the information");
  });

  it("does not reveal whether a number has an account when logging in", () => {
    expect(signInErrorMessage("auth/user-not-found")).toBe(
      signInErrorMessage("auth/wrong-password"),
    );
  });
});
