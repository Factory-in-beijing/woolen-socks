import type { LicenceCategory } from "@drivenet/schemas";

export interface Ticket {
  readonly id: number;
  readonly category: LicenceCategory;
  readonly topicId: number;
  readonly question: string;
  readonly answers: readonly [string, string, string];
  /** Index of the correct answer. Never sent to a client before that question is answered. */
  readonly right: number;
  /** Explanation in three parts: plain, emphasised, plain. */
  readonly explanation: readonly [string, string, string];
  readonly imageUrl: string | null;
}

export interface Topic {
  readonly id: number;
  readonly title: string;
}

/** Port: the versioned question bank. Read-only and loaded into memory, so no database reads per question. */
export interface ContentCatalog {
  readonly version: string;
  topics(category: LicenceCategory): readonly Topic[];
  /** Tickets of a category, ordered by id. */
  tickets(category: LicenceCategory): readonly Ticket[];
  ticket(id: number): Ticket | undefined;
  hasSign(code: string): boolean;
}
