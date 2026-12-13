import type { Tx } from "../../../shared/domain/tx.ts";
import { err, ok, type Result } from "../../../shared/domain/result.ts";
import { AppError } from "../../../shared/errors.ts";
import type { QuickTest } from "../domain/quick-test.ts";
import type { LearningDeps, Student } from "./deps.ts";

/** Somebody else's test looks exactly like a missing one. */
export async function findQuickTest(
  deps: LearningDeps,
  tx: Tx,
  student: Student,
  id: string,
): Promise<Result<QuickTest>> {
  const test = await deps.quickTests.get(tx, id);
  return test && test.userId === student
    ? ok(test)
    : err(new AppError("not_found", "Test not found"));
}
