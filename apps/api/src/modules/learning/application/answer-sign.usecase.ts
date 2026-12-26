import { err, ok, type Result } from "../../../shared/domain/result.ts";
import { AppError } from "../../../shared/errors.ts";
import { recordAnswer } from "../domain/progress.ts";
import type { LearningDeps, Student } from "./deps.ts";

/** One sign-quiz answer: the student saw `code` and picked `chosenCode`. */
export async function answerSign(
  deps: LearningDeps,
  student: Student,
  input: { code: string; chosenCode: string },
): Promise<Result<{ correct: boolean }>> {
  if (!deps.catalog.hasSign(input.code) || !deps.catalog.hasSign(input.chosenCode)) {
    return err(new AppError("not_found", "Sign not found"));
  }
  const correct = input.code === input.chosenCode;
  return deps.uow.run(async (tx) => {
    const record = await deps.progress.sign(tx, student, input.code);
    const rightInARow = deps.rules.mistakes.rightInARowToClear;
    deps.progress.saveSign(tx, student, record, recordAnswer(record.entry, correct, rightInARow));
    return ok({ correct });
  });
}
