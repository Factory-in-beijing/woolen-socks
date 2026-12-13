import type { Schemas } from "./contract.ts";
import type { LicenceCategory } from "@drivenet/schemas";
import { ok, type Result } from "../../../shared/domain/result.ts";
import type { LearningDeps } from "./deps.ts";

export function listTopics(
  deps: LearningDeps,
  category: LicenceCategory,
): Result<Schemas["TopicList"]> {
  const tickets = deps.catalog.tickets(category);
  return ok({
    contentVersion: deps.catalog.version,
    items: deps.catalog.topics(category).map((topic) => ({
      id: topic.id,
      title: topic.title,
      ticketCount: tickets.filter((t) => t.topicId === topic.id).length,
    })),
  });
}
