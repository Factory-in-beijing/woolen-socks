import { describe, expect, it } from "vitest";
import { passStreak, secondsLeft } from "./quickTest";

const run = (score: number) => ({ score, when: "", time: "" });

describe("passStreak", () => {
  it("counts passes from the newest run until the first failure", () => {
    expect(passStreak([run(28), run(27), run(24), run(29)], 25, 5)).toBe(2);
  });
  it("is zero when the newest run failed", () => {
    expect(passStreak([run(20), run(29)], 25, 5)).toBe(0);
  });
  it("never exceeds the goal", () => {
    expect(passStreak([run(30), run(30), run(30)], 25, 2)).toBe(2);
  });
});

describe("secondsLeft", () => {
  const start = 1_000_000;
  it("counts down from the start time, whatever happened in between", () => {
    expect(secondsLeft(start, start, 1800)).toBe(1800);
    expect(secondsLeft(start, start + 312_400, 1800)).toBe(1488);
    // back from ten minutes in the background: the clock is right at once
    expect(secondsLeft(start, start + 912_000, 1800)).toBe(888);
  });
  it("stops at zero and never goes above the limit", () => {
    expect(secondsLeft(start, start + 5_000_000, 1800)).toBe(0);
    expect(secondsLeft(start, start - 3_000, 1800)).toBe(1800);
  });
});
