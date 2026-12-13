import { err, ok, type Result } from "../../../shared/domain/result.ts";
import { AppError } from "../../../shared/errors.ts";
import type { Ticket } from "../domain/content.ts";
import { recordAnswer } from "../domain/progress.ts";
import {
  answerQuestion,
  expireIfOverdue,
  mistakeCount,
  type QuickTest,
} from "../domain/quick-test.ts";
import type { Schemas } from "./contract.ts";
import type { LearningDeps, Student } from "./deps.ts";
import { three } from "./views.ts";
import { findQuickTest } from "./find-quick-test.ts";

/** One answer: the attempt and the student's ticket progress change together or not at all. */
export async function answerQuickTest(
  deps: LearningDeps,
  student: Student,
  input: { id: string; number: number; choice: number },
) {
  return deps.uow.run(async (tx) => {
    const found = await findQuickTest(deps, tx, student, input.id);
    if (!found.ok) return found;
    const now = deps.clock.now();
    const current = expireIfOverdue(found.value, now);
    if (current !== found.value) {
      deps.quickTests.save(tx, current);
      return err(new AppError("invalid_transition", "Time is up"));
    }
    const progress = await deps.progress.tickets(tx, student, current.category);

    const answered = answerQuestion(current, input.number, input.choice, now);
    if (!answered.ok) return answered;
    const { test, isNew } = answered.value;
    const question = test.questions[input.number - 1];
    if (!question) return err(new AppError("not_found", "No such question"));
    const correct = question.right === input.choice;

    if (isNew) {
      deps.quickTests.save(tx, test);
      const rightInARow = deps.rules.mistakes.rightInARowToClear;
      deps.progress.saveTickets(
        tx,
        student,
        test.category,
        recordAnswer(progress, String(question.id), correct, rightInARow),
      );
    }
    return result(test, correct, question);
  });
}

const result = (
  test: QuickTest,
  correct: boolean,
  question: Ticket,
): Result<Schemas["QuickTestVerdict"]> =>
  ok({
    correct,
    rightChoice: question.right,
    explanation: three(question.explanation),
    status: test.status,
    failReason: test.failReason,
    mistakes: mistakeCount(test),
    answered: Object.keys(test.answers).length,
  });
