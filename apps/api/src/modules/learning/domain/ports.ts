import type { LicenceCategory } from "@drivenet/schemas";
import type { PrincipalId } from "../../../shared/domain/ids.ts";
import type { Tx } from "../../../shared/domain/tx.ts";
import type { Entry, EntryRecord, Progress } from "./progress.ts";
import type { FinishedTest, QuickTest } from "./quick-test.ts";

/** Which test a student has open. `version` and `createdAt` are those of the stored pointer. */
export interface ActivePointer {
  readonly testId: string;
  readonly version: number;
  readonly createdAt: Date;
}

export interface QuickTestRepository {
  get(tx: Tx, id: string): Promise<QuickTest | undefined>;
  /** Creates or replaces; the status only ever moves through the domain's transition table. */
  save(tx: Tx, test: QuickTest): void;
  /** The one test a student has open, if any. */
  active(tx: Tx, userId: PrincipalId): Promise<ActivePointer | undefined>;
  setActive(tx: Tx, userId: PrincipalId, testId: string, previous: ActivePointer | undefined): void;
  /** Passed and failed tests, newest first, as summaries: the history never loads the questions. */
  finished(userId: PrincipalId, limit: number): Promise<FinishedTest[]>;
}

/** One document per student (and per licence category for tickets): one screen, one read. */
export interface ProgressRepository {
  tickets(tx: Tx, userId: PrincipalId, category: LicenceCategory): Promise<Progress>;
  saveTickets(tx: Tx, userId: PrincipalId, category: LicenceCategory, progress: Progress): void;
  signs(tx: Tx, userId: PrincipalId): Promise<Progress>;
  /** Only the entries of these tickets, for a page of the list. */
  ticketEntries(
    tx: Tx,
    userId: PrincipalId,
    category: LicenceCategory,
    ticketIds: readonly number[],
  ): Promise<Progress["entries"]>;

  /** Answering is the most frequent write: it must cost the same however much the student has already answered. */
  ticket(
    tx: Tx,
    userId: PrincipalId,
    category: LicenceCategory,
    ticketId: number,
  ): Promise<EntryRecord>;
  saveTicket(
    tx: Tx,
    userId: PrincipalId,
    category: LicenceCategory,
    record: EntryRecord,
    next: Entry,
  ): void;
  sign(tx: Tx, userId: PrincipalId, code: string): Promise<EntryRecord>;
  saveSign(tx: Tx, userId: PrincipalId, record: EntryRecord, next: Entry): void;
}
