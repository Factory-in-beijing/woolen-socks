import type { LicenceCategory } from "@drivenet/schemas";
import { err, ok, type Result } from "../../../shared/domain/result.ts";
import { AppError } from "../../../shared/errors.ts";
import { abandon, pickQuestions, type QuickTest } from "../domain/quick-test.ts";
import type { LearningDeps, Student } from "./deps.ts";
import { quickTestView } from "./views.ts";

/** Starting closes whatever test was still open: a student runs one test at a time, on any device. */
export async function startQuickTest(
  deps: LearningDeps,
  student: Student,
  category: LicenceCategory,
): Promise<Result<ReturnType<typeof quickTestView>>> {
  const rules = deps.rules.quickTest;
  const questions = pickQuestions(deps.catalog.tickets(category), rules.questionCount, deps.random);
  if (questions.length < rules.questionCount) {
    return err(new AppError("dependency_unavailable", "The question bank is not loaded"));
  }
  const id = deps.newId();
  return deps.uow.run(async (tx) => {
    const now = deps.clock.now();
    const pointer = await deps.quickTests.active(tx, student);
    const open = pointer ? await deps.quickTests.get(tx, pointer.testId) : undefined;
    const test: QuickTest = {
      id,
      userId: student,
      category,
      contentVersion: deps.catalog.version,
      definitionVersion: deps.rules.version,
      rules: { maxMistakes: rules.maxMistakes, stopWhenOverLimit: rules.stopWhenOverLimit },
      questions,
      answers: {},
      status: "active",
      failReason: null,
      startedAt: now,
      deadline: new Date(now.getTime() + rules.timeLimitMinutes * 60_000),
      finishedAt: null,
      version: 1,
    };
    if (open?.status === "active") deps.quickTests.save(tx, abandon(open, now));
    deps.quickTests.save(tx, test);
    deps.quickTests.setActive(tx, student, id, pointer);
    return ok(quickTestView(test, now));
  });
}
