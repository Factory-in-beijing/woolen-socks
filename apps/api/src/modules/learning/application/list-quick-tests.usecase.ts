import type { Schemas } from "./contract.ts";
import { ok, type Result } from "../../../shared/domain/result.ts";
import { expireIfOverdue, passStreak } from "../domain/quick-test.ts";
import type { LearningDeps, Student } from "./deps.ts";
import { quickTestSummary } from "./views.ts";

/** The quick-test landing screen: the rules, the streak and the last runs. */
export async function listQuickTests(
  deps: LearningDeps,
  student: Student,
): Promise<Result<Schemas["QuickTestOverview"]>> {
  // A test the student walked away from counts as soon as its time is over.
  await deps.uow.run(async (tx) => {
    const openId = (await deps.quickTests.active(tx, student))?.testId;
    const open = openId ? await deps.quickTests.get(tx, openId) : undefined;
    if (!open) return;
    const test = expireIfOverdue(open, deps.clock.now());
    if (test !== open) deps.quickTests.save(tx, test);
  });
  const { questionCount, maxMistakes, timeLimitMinutes, passesInRowGoal, historySize } =
    deps.rules.quickTest;
  const finished = await deps.quickTests.finished(student, historySize);
  return ok({
    rules: { questionCount, maxMistakes, timeLimitMinutes, passesInRowGoal },
    streak: passStreak(
      finished.map((test) => test.status),
      passesInRowGoal,
    ),
    items: finished.map(quickTestSummary),
  });
}
