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
    const next = mark(await deps.progress.signs(tx, student), input.code, input);
    deps.progress.saveSigns(tx, student, next);
    const entry = next.entries[input.code];
    return ok({ learned: entry?.learned ?? false, saved: entry?.saved ?? false });
  });
}
