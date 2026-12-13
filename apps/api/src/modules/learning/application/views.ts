import type { Schemas } from "./contract.ts";
import type { Ticket } from "../domain/content.ts";
import type { Entry } from "../domain/progress.ts";
import { correctCount, mistakeCount, type QuickTest } from "../domain/quick-test.ts";

/** A fresh copy that keeps the "exactly three" type. */
export const three = ([a, b, c]: readonly [string, string, string]): [string, string, string] => [
  a,
  b,
  c,
];

/** A ticket before it is answered: no correct answer, no explanation (the server decides, principle 2). */
export const ticketView = (ticket: Ticket, entry: Entry | undefined): Schemas["Ticket"] => ({
  id: ticket.id,
  topicId: ticket.topicId,
  question: ticket.question,
  answers: three(ticket.answers),
  imageUrl: ticket.imageUrl,
  saved: entry?.saved ?? false,
  lastResult: entry?.last ?? null,
});

/** A running or finished test. The answer and explanation appear only for questions already answered. */
export function quickTestView(test: QuickTest, now: Date): Schemas["QuickTest"] {
  return {
    id: test.id,
    status: test.status,
    failReason: test.failReason,
    startedAt: test.startedAt.toISOString(),
    deadline: test.deadline.toISOString(),
    finishedAt: test.finishedAt?.toISOString() ?? null,
    serverTime: now.toISOString(),
    maxMistakes: test.rules.maxMistakes,
    mistakes: mistakeCount(test),
    correct: correctCount(test),
    questions: test.questions.map((q, index) => {
      const choice = test.answers[String(index + 1)];
      const answered = choice !== undefined;
      return {
        number: index + 1,
        ticketId: q.id,
        topicId: q.topicId,
        question: q.question,
        answers: three(q.answers),
        imageUrl: q.imageUrl,
        yourChoice: choice ?? null,
        rightChoice: answered ? q.right : null,
        explanation: answered ? [...q.explanation] : null,
      };
    }),
  };
}

export const quickTestSummary = (test: QuickTest): Schemas["QuickTestSummary"] => {
  const finishedAt = test.finishedAt ?? test.startedAt;
  return {
    id: test.id,
    status: test.status,
    failReason: test.failReason,
    finishedAt: finishedAt.toISOString(),
    durationSeconds: Math.round((finishedAt.getTime() - test.startedAt.getTime()) / 1000),
    questionCount: test.questions.length,
    mistakes: mistakeCount(test),
    correct: correctCount(test),
  };
};
