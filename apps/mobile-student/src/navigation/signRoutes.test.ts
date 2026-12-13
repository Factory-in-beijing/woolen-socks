import { describe, expect, it } from "vitest";
import { parseSignGroupId, signGroupRoute, signQuizRoute } from "./signRoutes";

describe("sign routes", () => {
  it("carry the group number", () => {
    expect(signGroupRoute(1)).toBe("/sign-group/1");
    expect(signQuizRoute(8)).toBe("/sign-quiz/8");
  });

  it("accept only the number of an existing group", () => {
    expect(parseSignGroupId("8", 8)).toBe(8);
    for (const bad of ["0", "9", "1.5", "01", "abc", "", undefined, ["1"]]) {
      expect(parseSignGroupId(bad, 8)).toBeNull();
    }
  });
});
