import type { Schemas } from "./contract.ts";
import { ok, type Result } from "../../../shared/domain/result.ts";
import type { LearningDeps, Student } from "./deps.ts";

/** Every sign the student has touched; the catalogue (a few hundred signs) bounds the size. */
export async function getSignProgress(
  deps: LearningDeps,
  student: Student,
): Promise<Result<Schemas["SignProgressList"]>> {
  const progress = await deps.uow.read((tx) => deps.progress.signs(tx, student));
  return ok({
    items: Object.entries(progress.entries).map(([code, entry]) => ({
      code,
      learned: entry.learned,
      saved: entry.saved,
      toFix: entry.toFix,
      wrongCount: entry.wrongCount,
    })),
  });
}
