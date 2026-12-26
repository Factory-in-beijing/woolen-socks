import { describe, expect, it } from "vitest";
import { mark, recordAnswer, resetAnswers, type Entry } from "./progress.ts";

const answer = (entry: Entry | undefined, correct: boolean) => recordAnswer(entry, correct, 2);

describe("progress", () => {
  it("keeps a mistake on the list until it is answered right twice in a row", () => {
    let entry = answer(undefined, false);
    expect(entry.toFix).toBe(true);
    entry = answer(entry, true);
    expect(entry.toFix).toBe(true);
    entry = answer(entry, false);
    entry = answer(entry, true);
    expect(entry.toFix).toBe(true);
    entry = answer(entry, true);
    expect(entry).toMatchObject({ toFix: false, wrongCount: 2, last: "right" });
  });

  it("does not put a ticket answered right on the mistakes list", () => {
    expect(answer(undefined, true).toFix).toBe(false);
  });

  it("reset clears answers and mistakes but keeps what was saved", () => {
    const wrong = answer(undefined, false);
    const entries = { "7": mark(wrong, { saved: true }), "8": wrong };
    const reset = resetAnswers({ entries, version: 3, createdAt: null });
    expect(Object.keys(reset.entries)).toEqual(["7"]);
    expect(reset.entries["7"]).toMatchObject({ saved: true, toFix: false, last: null });
  });
});
