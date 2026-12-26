import { err, ok, type Result } from "../../../shared/domain/result.ts";
import { AppError } from "../../../shared/errors.ts";
import { mark } from "../domain/progress.ts";
import type { LearningDeps, Student } from "./deps.ts";

export async function markSign(
  deps: LearningDeps,
  student: Student,
  input: { code: string; learned?: boolean | undefined; saved?: boolean | undefined },
): Promise<Result<{ learned: boolean; saved: boolean }>> {
  if (!deps.catalog.hasSign(input.code)) return err(new AppError("not_found", "Sign not found"));
  return deps.uow.run(async (tx) => {
    const record = await deps.progress.sign(tx, student, input.code);
    const next = mark(record.entry, input);
    deps.progress.saveSign(tx, student, record, next);
    return ok({ learned: next.learned, saved: next.saved });
  });
}
