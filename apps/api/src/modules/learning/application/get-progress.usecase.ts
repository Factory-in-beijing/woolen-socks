import type { Schemas } from "./contract.ts";
import type { LicenceCategory } from "@drivenet/schemas";
import { ok, type Result } from "../../../shared/domain/result.ts";
import type { Ticket } from "../domain/content.ts";
import type { Progress } from "../domain/progress.ts";
import type { LearningDeps, Student } from "./deps.ts";

const tally = (tickets: readonly Ticket[], progress: Progress) => {
  const results = tickets.map((t) => progress.entries[String(t.id)]?.last);
  return {
    total: tickets.length,
    right: results.filter((r) => r === "right").length,
    wrong: results.filter((r) => r === "wrong").length,
  };
};

/** The Tickets screen: totals, per topic, and where "In order" continues. One stored document. */
export async function getProgress(
  deps: LearningDeps,
  student: Student,
  category: LicenceCategory,
): Promise<Result<Schemas["Progress"]>> {
  const tickets = deps.catalog.tickets(category);
  const progress = await deps.uow.read((tx) => deps.progress.tickets(tx, student, category));
  const totals = tally(tickets, progress);
  const nextIndex = tickets.findIndex((t) => !progress.entries[String(t.id)]?.last);
  const answeredBefore = tickets.slice(0, nextIndex === -1 ? tickets.length : nextIndex);
  return ok({
    category,
    contentVersion: deps.catalog.version,
    ...totals,
    left: totals.total - totals.right - totals.wrong,
    mistakesCount: tickets.filter((t) => progress.entries[String(t.id)]?.toFix).length,
    savedCount: tickets.filter((t) => progress.entries[String(t.id)]?.saved).length,
    nextTicketId: tickets[nextIndex]?.id ?? null,
    recent: answeredBefore.slice(-deps.rules.recentTickets).map((t) => ({
      ticketId: t.id,
      correct: progress.entries[String(t.id)]?.last === "right",
    })),
    topics: deps.catalog.topics(category).map((topic) => ({
      topicId: topic.id,
      ...tally(
        tickets.filter((t) => t.topicId === topic.id),
        progress,
      ),
    })),
  });
}
