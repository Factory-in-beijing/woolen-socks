// Public interface of module "learning" — the only file other modules may import (principle 3).
import { randomInt, randomUUID } from "node:crypto";
import type { FastifyInstance } from "fastify";
import type { LearningDeps } from "./application/deps.ts";
import { LEARNING_DEFINITION } from "./definition.ts";
import type { ContentCatalog } from "./domain/content.ts";
import { registerLearningRoutes, type LearningHttpDeps } from "./http/routes.ts";
import { firestoreLearningRepositories } from "./infrastructure/repositories.ts";
import { sampleCatalog } from "./infrastructure/sample-catalog.ts";

export const moduleId = "learning" as const;
export { sampleCatalog, type ContentCatalog };

export type LearningOptions = Pick<LearningDeps, "uow" | "clock" | "catalog">;

export interface LearningModule {
  register(app: FastifyInstance, http: LearningHttpDeps): void;
}

const RANDOM_STEPS = 2 ** 32;

export function createLearningModule(options: LearningOptions): LearningModule {
  const deps: LearningDeps = {
    ...options,
    ...firestoreLearningRepositories(options.clock),
    rules: LEARNING_DEFINITION,
    newId: () => randomUUID(),
    random: () => randomInt(RANDOM_STEPS) / RANDOM_STEPS,
  };
  return { register: (app, http) => registerLearningRoutes(app, deps, http) };
}
