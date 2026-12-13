import { ok, type Result } from "../../../shared/domain/result.ts";
import { expireIfOverdue } from "../domain/quick-test.ts";
import type { LearningDeps, Student } from "./deps.ts";
import { findQuickTest } from "./find-quick-test.ts";
import { quickTestView } from "./views.ts";

export async function getQuickTest(
  deps: LearningDeps,
  student: Student,
  id: string,
): Promise<Result<ReturnType<typeof quickTestView>>> {
  return deps.uow.run(async (tx) => {
    const found = await findQuickTest(deps, tx, student, id);
    if (!found.ok) return found;
    const now = deps.clock.now();
    const test = expireIfOverdue(found.value, now);
    if (test !== found.value) deps.quickTests.save(tx, test);
    return ok(quickTestView(test, now));
  });
}
