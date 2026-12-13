import { ok, type Result } from "../../../shared/domain/result.ts";
import { abandon, type QuickTestStatus } from "../domain/quick-test.ts";
import type { LearningDeps, Student } from "./deps.ts";
import { findQuickTest } from "./find-quick-test.ts";

/** "Leave the test?": the attempt is not saved in history or counted. */
export async function abandonQuickTest(
  deps: LearningDeps,
  student: Student,
  id: string,
): Promise<Result<{ status: QuickTestStatus }>> {
  return deps.uow.run(async (tx) => {
    const found = await findQuickTest(deps, tx, student, id);
    if (!found.ok) return found;
    const test = abandon(found.value, deps.clock.now());
    if (test !== found.value) deps.quickTests.save(tx, test);
    return ok({ status: test.status });
  });
}
