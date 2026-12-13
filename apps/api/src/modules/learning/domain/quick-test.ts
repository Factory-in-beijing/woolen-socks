import { defineStateMachine } from "../../../shared/domain/state-machine.ts";
import type { PrincipalId } from "../../../shared/domain/ids.ts";
import { err, ok, type Result } from "../../../shared/domain/result.ts";
import { AppError } from "../../../shared/errors.ts";
import type { LicenceCategory } from "@drivenet/schemas";
import type { Ticket } from "./content.ts";

export type QuickTestStatus = "active" | "passed" | "failed" | "abandoned";
export type FailReason = "mistakes" | "time";

/** The scoring rules a test started under; a later change of the definition does not touch it (principle 12). */
export interface AttemptRules {
  readonly maxMistakes: number;
  readonly stopWhenOverLimit: boolean;
}

const machine = defineStateMachine({
  active: { pass: "passed", fail: "failed", abandon: "abandoned" },
  passed: {},
  failed: {},
  abandoned: {},
} as const);

export interface QuickTest {
  readonly id: string;
  readonly userId: PrincipalId;
  readonly category: LicenceCategory;
  readonly contentVersion: string;
  readonly definitionVersion: number;
  readonly rules: AttemptRules;
  /** A copy of the picked tickets, so a new content version cannot change a running test. */
  readonly questions: readonly Ticket[];
  /** Question number (1-based) → chosen answer. */
  readonly answers: Readonly<Record<string, number>>;
  readonly status: QuickTestStatus;
  readonly failReason: FailReason | null;
  readonly startedAt: Date;
  readonly deadline: Date;
  readonly finishedAt: Date | null;
  readonly version: number;
}

/** What the history shows of a passed or failed test. The questions themselves are not needed for it. */
export interface FinishedTest {
  readonly id: string;
  readonly status: QuickTestStatus;
  readonly failReason: FailReason | null;
  readonly startedAt: Date;
  readonly finishedAt: Date;
  readonly questionCount: number;
  readonly mistakes: number;
  readonly correct: number;
}

/** `random()` returns [0, 1). Injected so a test can fix the choice (principle 20). */
export function pickQuestions(
  pool: readonly Ticket[],
  count: number,
  random: () => number,
): Ticket[] {
  const left = [...pool];
  const picked: Ticket[] = [];
  while (picked.length < count && left.length > 0) {
    picked.push(...left.splice(Math.floor(random() * left.length), 1));
  }
  return picked;
}

export const mistakeCount = (test: Pick<QuickTest, "questions" | "answers">): number =>
  Object.entries(test.answers).filter(
    ([number, choice]) => test.questions[Number(number) - 1]?.right !== choice,
  ).length;

export const correctCount = (test: Pick<QuickTest, "questions" | "answers">): number =>
  Object.keys(test.answers).length - mistakeCount(test);

const finish = (
  test: QuickTest,
  event: "pass" | "fail" | "abandon",
  at: Date,
  failReason: FailReason | null,
): QuickTest => ({
  ...test,
  status: machine.next(test.status, event),
  failReason,
  finishedAt: at,
  version: test.version + 1,
});

const isOverdue = (test: QuickTest, now: Date): boolean =>
  test.status === "active" && now.getTime() >= test.deadline.getTime();

/** A test whose time ran out is failed, dated at the deadline. */
export const expireIfOverdue = (test: QuickTest, now: Date): QuickTest =>
  isOverdue(test, now) ? finish(test, "fail", test.deadline, "time") : test;

/** Leaving a test: it is not counted. An overdue one has already failed and stays failed. */
export const abandon = (test: QuickTest, now: Date): QuickTest => {
  const current = expireIfOverdue(test, now);
  return current.status === "active" ? finish(current, "abandon", now, null) : current;
};

export interface AnswerOutcome {
  readonly test: QuickTest;
  /** False for a repeat of an answer already given: nothing changes and nothing is counted twice. */
  readonly isNew: boolean;
}

/** One answer per question. The test ends by itself when it is decided. */
export function answerQuestion(
  test: QuickTest,
  number: number,
  choice: number,
  now: Date,
): Result<AnswerOutcome> {
  const question = test.questions[number - 1];
  if (!question) return err(new AppError("not_found", "No such question"));
  const previous = test.answers[String(number)];
  if (previous !== undefined) {
    return previous === choice
      ? ok({ test, isNew: false })
      : err(new AppError("invalid_transition", "Question is already answered"));
  }
  if (test.status !== "active") return err(new AppError("invalid_transition", "Test has ended"));

  const answered: QuickTest = {
    ...test,
    answers: { ...test.answers, [number]: choice },
    version: test.version + 1,
  };
  const mistakes = mistakeCount(answered);
  const complete = Object.keys(answered.answers).length === answered.questions.length;
  const over = mistakes > test.rules.maxMistakes;
  if (over && (test.rules.stopWhenOverLimit || complete)) {
    return ok({ test: finish(answered, "fail", now, "mistakes"), isNew: true });
  }
  if (complete) return ok({ test: finish(answered, "pass", now, null), isNew: true });
  return ok({ test: answered, isNew: true });
}

/** Passes in a row, newest first, counted up to the goal. */
export function passStreak(newestFirst: readonly QuickTestStatus[], goal: number): number {
  const firstFail = newestFirst.findIndex((status) => status !== "passed");
  return Math.min(firstFail === -1 ? newestFirst.length : firstFail, goal);
}
