import { describe, expect, it } from "vitest";
import { emptyProgress, mark, recordAnswer, resetAnswers, type Progress } from "./progress.ts";

const answer = (progress: Progress, correct: boolean) => recordAnswer(progress, "7", correct, 2);

describe("progress", () => {
  it("keeps a mistake on the list until it is answered right twice in a row", () => {
    let progress = answer(emptyProgress, false);
    expect(progress.entries["7"]?.toFix).toBe(true);
    progress = answer(progress, true);
    expect(progress.entries["7"]?.toFix).toBe(true);
    progress = answer(progress, false);
    progress = answer(progress, true);
    expect(progress.entries["7"]?.toFix).toBe(true);
    progress = answer(progress, true);
    expect(progress.entries["7"]).toMatchObject({ toFix: false, wrongCount: 2, last: "right" });
  });

  it("does not put a ticket answered right on the mistakes list", () => {
    expect(answer(emptyProgress, true).entries["7"]?.toFix).toBe(false);
  });

  it("reset clears answers and mistakes but keeps what was saved", () => {
    const answered = answer(recordAnswer(emptyProgress, "8", false, 2), false);
    const reset = resetAnswers(mark(answered, "7", { saved: true }));
    expect(Object.keys(reset.entries)).toEqual(["7"]);
    expect(reset.entries["7"]).toMatchObject({ saved: true, toFix: false, last: null });
  });
});
