import type { LicenceCategory } from "@drivenet/schemas";
import { ok, type Result } from "../../../shared/domain/result.ts";
import type { LearningDeps, Student } from "./deps.ts";
import { ticketView } from "./views.ts";

export async function listTickets(
  deps: LearningDeps,
  student: Student,
  query: {
    category: LicenceCategory;
    topicIds: readonly number[];
    afterId: number;
    limit: number;
  },
): Promise<Result<{ items: ReturnType<typeof ticketView>[]; nextId: number | null }>> {
  const matching = deps.catalog
    .tickets(query.category)
    .filter((t) => t.id > query.afterId)
    .filter((t) => query.topicIds.length === 0 || query.topicIds.includes(t.topicId));
  const page = matching.slice(0, query.limit);
  const entries = await deps.uow.read((tx) =>
    deps.progress.ticketEntries(
      tx,
      student,
      query.category,
      page.map((t) => t.id),
    ),
  );
  return ok({
    items: page.map((t) => ticketView(t, entries[String(t.id)])),
    nextId: matching.length > page.length ? (page.at(-1)?.id ?? null) : null,
  });
}
