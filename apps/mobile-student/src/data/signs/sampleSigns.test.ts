import { describe, expect, it } from "vitest";
import { SAMPLE_SIGN_GROUP_COUNT, sampleSignGroup } from "./sampleSigns";

const groupIds = Array.from({ length: SAMPLE_SIGN_GROUP_COUNT }, (_, i) => i + 1);

describe("sample sign groups", () => {
  it("has the eight groups of the design, numbered from 1", () => {
    expect(SAMPLE_SIGN_GROUP_COUNT).toBe(8);
    expect(groupIds.map((id) => sampleSignGroup(id).id)).toEqual(groupIds);
  });

  it.each(groupIds)("group %i has valid learned and quiz indexes and unique sign codes", (id) => {
    const { signs, learned, quizOrder } = sampleSignGroup(id);
    const inRange = (i: number) => Number.isInteger(i) && i >= 0 && i < signs.length;
    expect(signs.length).toBeGreaterThan(0);
    expect(learned.every(inRange)).toBe(true);
    expect(quizOrder.every(inRange)).toBe(true);
    expect(new Set(quizOrder).size).toBe(quizOrder.length);
    expect(new Set(signs.map((s) => s.code)).size).toBe(signs.length);
    expect(signs.every((s) => s.svg.startsWith("<svg"))).toBe(true);
  });

  it("rejects an unknown group instead of falling back to another one", () => {
    expect(() => sampleSignGroup(9)).toThrow(RangeError);
  });
});
