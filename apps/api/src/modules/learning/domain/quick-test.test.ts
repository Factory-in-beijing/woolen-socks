import { describe, expect, it } from "vitest";
import { principalId } from "../../../shared/domain/ids.ts";
import { LEARNING_DEFINITION } from "../definition.ts";
import type { Ticket } from "./content.ts";
import {
  abandon,
  answerQuestion,
  expireIfOverdue,
  mistakeCount,
  passStreak,
  pickQuestions,
  type QuickTest,
} from "./quick-test.ts";

const rules = LEARNING_DEFINITION.quickTest;
const start = new Date("2026-12-13T08:00:00Z");
const soon = new Date("2026-12-13T08:05:00Z");

const ticket = (id: number): Ticket => ({
  id,
  category: "B",
  topicId: 1,
  question: `q${id}`,
  answers: ["a", "b", "c"],
  right: 0,
  explanation: ["", "", ""],
  imageUrl: null,
});
const tickets = Array.from({ length: 30 }, (_, i) => ticket(i + 1));

const fresh = (): QuickTest => ({
  id: "t1",
  userId: principalId("u1"),
  category: "B",
  contentVersion: "c1",
  definitionVersion: 1,
  rules: { maxMistakes: rules.maxMistakes, stopWhenOverLimit: true },
  questions: tickets,
  answers: {},
  status: "active",
  failReason: null,
  startedAt: start,
  deadline: new Date(start.getTime() + rules.timeLimitMinutes * 60_000),
  finishedAt: null,
  version: 1,
});

/** Answers questions 1..n in order; `wrong` of them (the first ones) incorrectly. */
function play(n: number, wrong: number): QuickTest {
  let test = fresh();
  for (let number = 1; number <= n; number++) {
    const result = answerQuestion(test, number, number <= wrong ? 1 : 0, soon);
    if (!result.ok) throw result.error;
    test = result.value.test;
  }
  return test;
}

describe("quick test rules", () => {
  it("passes with the allowed number of mistakes", () => {
    expect(play(30, rules.maxMistakes).status).toBe("passed");
  });

  it("fails on the mistake over the limit, at once", () => {
    const test = play(rules.maxMistakes + 1, rules.maxMistakes + 1);
    expect(test.status).toBe("failed");
    expect(test.failReason).toBe("mistakes");
    const after = answerQuestion(test, 20, 0, soon);
    expect(after.ok).toBe(false);
  });

  it("can be told to run to the end instead (open question #8)", () => {
    let test: QuickTest = { ...fresh(), rules: { maxMistakes: 5, stopWhenOverLimit: false } };
    for (let number = 1; number <= 30; number++) {
      const result = answerQuestion(test, number, number <= 7 ? 1 : 0, soon);
      if (!result.ok) throw result.error;
      test = result.value.test;
      if (number < 30) expect(test.status).toBe("active");
    }
    expect(test.status).toBe("failed");
  });

  it("counts an answer once and does not allow changing it", () => {
    const test = play(1, 1);
    const same = answerQuestion(test, 1, 1, soon);
    expect(same.ok && same.value.isNew).toBe(false);
    expect(answerQuestion(test, 1, 0, soon).ok).toBe(false);
    expect(mistakeCount(test)).toBe(1);
  });

  it("fails at the deadline, and leaving later does not undo that", () => {
    const late = fresh().deadline;
    const expired = expireIfOverdue(fresh(), late);
    expect([expired.status, expired.failReason]).toEqual(["failed", "time"]);
    expect(abandon(fresh(), late).status).toBe("failed");
    expect(abandon(fresh(), soon).status).toBe("abandoned");
  });

  it("picks distinct questions, the same ones for the same random source", () => {
    const pick = () => {
      let step = 0;
      return pickQuestions(tickets, 10, () => (step++ % 10) / 10).map((t) => t.id);
    };
    expect(new Set(pick()).size).toBe(10);
    expect(pick()).toEqual(pick());
  });

  it("counts passes in a row from the newest run", () => {
    expect(passStreak(["passed", "passed", "failed", "passed"], 5)).toBe(2);
    expect(passStreak(["failed", "passed"], 5)).toBe(0);
    expect(passStreak(["passed", "passed", "passed"], 2)).toBe(2);
  });
});
