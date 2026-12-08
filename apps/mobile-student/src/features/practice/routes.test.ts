import { describe, expect, it } from "vitest";
import { signGroupRoute, signQuizRoute } from "./routes";

describe("sign routes", () => {
  it("uses the unsuffixed route for group 1 and the group number for the rest", () => {
    expect(signGroupRoute(1)).toBe("/sign-group");
    expect(signGroupRoute(7)).toBe("/sign-group7");
    expect(signQuizRoute(1)).toBe("/sign-quiz");
    expect(signQuizRoute(8)).toBe("/sign-quiz8");
  });
});
