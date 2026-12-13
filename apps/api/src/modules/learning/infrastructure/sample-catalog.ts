import type { ContentCatalog, Ticket, Topic } from "../domain/content.ts";
import { SIGN_CODES } from "./sign-codes.ts";

const TOPICS: readonly Topic[] = [
  { id: 1, title: "Sample topic 1" },
  { id: 2, title: "Sample topic 2" },
  { id: 3, title: "Sample topic 3" },
];
const TICKETS = 90;

/**
 * PLACEHOLDER question bank for development and staging: the texts say they are samples and teach nothing.
 * The real bank replaces this adapter; nothing else changes (ports and adapters, principle 11).
 */
export function sampleCatalog(): ContentCatalog {
  const tickets: Ticket[] = Array.from({ length: TICKETS }, (_, index) => {
    const id = index + 1;
    return {
      id,
      category: "B",
      topicId: (index % TOPICS.length) + 1,
      question: `Sample question ${id}. The real question bank is not loaded yet.`,
      answers: ["Sample answer A", "Sample answer B", "Sample answer C"],
      right: index % 3,
      explanation: ["This is a ", "placeholder", " explanation."],
      imageUrl: null,
    };
  });
  const byId = new Map(tickets.map((t) => [t.id, t]));
  const signs = new Set(SIGN_CODES);
  return {
    version: "sample-1",
    topics: () => TOPICS,
    tickets: (category) => tickets.filter((t) => t.category === category),
    ticket: (id) => byId.get(id),
    hasSign: (code) => signs.has(code),
  };
}
