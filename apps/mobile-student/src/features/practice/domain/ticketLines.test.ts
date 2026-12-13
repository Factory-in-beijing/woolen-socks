import { describe, expect, it } from "vitest";
import { toLines } from "./ticketLines";

const module_ = (key: string) => ({ kind: "module" as const, key });
const topic = (key: string) => ({ kind: "topic" as const, key });
const keys = (lines: ReturnType<typeof toLines>) =>
  lines.map((line) => line.entries.map((entry) => entry.key));

describe("toLines", () => {
  it("puts topics two to a line and keeps every heading on its own line", () => {
    const lines = toLines([
      module_("m1"),
      topic("a"),
      topic("b"),
      topic("c"),
      module_("m2"),
      topic("d"),
    ]);
    expect(keys(lines)).toEqual([["m1"], ["a", "b"], ["c"], ["m2"], ["d"]]);
  });

  it("pairs a flat list of topics", () => {
    expect(keys(toLines([topic("a"), topic("b"), topic("c")]))).toEqual([["a", "b"], ["c"]]);
  });
});
