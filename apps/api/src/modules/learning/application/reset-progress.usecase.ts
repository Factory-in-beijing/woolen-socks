import type { LicenceCategory } from "@drivenet/schemas";
import { ok, type Result } from "../../../shared/domain/result.ts";
import { resetAnswers } from "../domain/progress.ts";
import type { LearningDeps, Student } from "./deps.ts";

export async function resetProgress(
  deps: LearningDeps,
  student: Student,
  category: LicenceCategory,
): Promise<Result<{ status: "ok" }>> {
  return deps.uow.run(async (tx) => {
    const progress = await deps.progress.tickets(tx, student, category);
    deps.progress.saveTickets(tx, student, category, resetAnswers(progress));
    return ok({ status: "ok" as const });
  });
}
