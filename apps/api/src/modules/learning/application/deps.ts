import type { PrincipalId } from "../../../shared/domain/ids.ts";
import type { UnitOfWork } from "../../../shared/domain/tx.ts";
import type { Clock } from "../../../shared/clock.ts";
import type { LearningRules } from "../definition.ts";
import type { ContentCatalog } from "../domain/content.ts";
import type { ProgressRepository, QuickTestRepository } from "../domain/ports.ts";

export interface LearningDeps {
  uow: UnitOfWork;
  clock: Clock;
  catalog: ContentCatalog;
  quickTests: QuickTestRepository;
  progress: ProgressRepository;
  rules: LearningRules;
  newId: () => string;
  /** Returns [0, 1). */
  random: () => number;
}

export type Student = PrincipalId;
