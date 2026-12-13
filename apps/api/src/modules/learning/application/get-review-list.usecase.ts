import type { Schemas } from "./contract.ts";
import type { LicenceCategory } from "@drivenet/schemas";
import { ok, type Result } from "../../../shared/domain/result.ts";
import type { Entry } from "../domain/progress.ts";
import type { LearningDeps, Student } from "./deps.ts";

/** Tickets before signs; inside each, by number ("2" before "10"). */
const bySortKey = (a: string, b: string): number => a.localeCompare(b, "en", { numeric: true });

export interface ReviewQuery {
  list: "mistakes" | "saved";
  category: LicenceCategory;
  kind: "ticket" | "sign" | undefined;
  topicId: number | undefined;
  after: string;
  limit: number;
}

/** Mistakes and Saved: the same screen over two selections of the progress documents. */
export async function getReviewList(
  deps: LearningDeps,
  student: Student,
  query: ReviewQuery,
): Promise<Result<Omit<Schemas["ReviewPage"], "nextCursor"> & { nextAfter: string | null }>> {
  const [tickets, signs] = await deps.uow.read((tx) =>
    Promise.all([
      deps.progress.tickets(tx, student, query.category),
      deps.progress.signs(tx, student),
    ]),
  );
  const listed = (entry: Entry) => (query.list === "mistakes" ? entry.toFix : entry.saved);

  const ticketItems = deps.catalog.tickets(query.category).flatMap((t) => {
    const entry = tickets.entries[String(t.id)];
    return entry && listed(entry)
      ? [
          {
            kind: "ticket" as const,
            id: String(t.id),
            topicId: t.topicId,
            question: t.question,
            wrongCount: entry.wrongCount,
            sortKey: `1:${t.id}`,
          },
        ]
      : [];
  });
  // Sign names and pictures are already in the app; only the code is needed.
  const signItems = Object.entries(signs.entries)
    .filter(([, entry]) => listed(entry))
    .map(([code, entry]) => ({
      kind: "sign" as const,
      id: code,
      topicId: null,
      question: null,
      wrongCount: entry.wrongCount,
      sortKey: `2:${code}`,
    }))
    .sort((a, b) => bySortKey(a.sortKey, b.sortKey));

  const all = [...ticketItems, ...signItems];
  const matching = all.filter(
    (item) =>
      (query.kind === undefined || item.kind === query.kind) &&
      (query.topicId === undefined || item.topicId === query.topicId),
  );
  // Keyset: "everything after this key", so an entry leaving the list between pages repeats nothing.
  const rest = query.after
    ? matching.filter((i) => bySortKey(i.sortKey, query.after) > 0)
    : matching;
  const page = rest.slice(0, query.limit);
  const topicCounts = new Map<number, number>();
  for (const item of ticketItems) {
    topicCounts.set(item.topicId, (topicCounts.get(item.topicId) ?? 0) + 1);
  }
  return ok({
    totals: { all: all.length, tickets: ticketItems.length, signs: signItems.length },
    topics: [...topicCounts].map(([topicId, count]) => ({ topicId, count })),
    items: page.map((item) => ({
      kind: item.kind,
      id: item.id,
      topicId: item.topicId,
      question: item.question,
      wrongCount: item.wrongCount,
    })),
    nextAfter: rest.length > page.length ? (page.at(-1)?.sortKey ?? null) : null,
  });
}
