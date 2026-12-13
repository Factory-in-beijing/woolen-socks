import type { LicenceCategory } from "@drivenet/schemas";
import type { PrincipalId } from "../../../shared/domain/ids.ts";
import type { Tx } from "../../../shared/domain/tx.ts";
import type { Progress } from "./progress.ts";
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
  saveSigns(tx: Tx, userId: PrincipalId, progress: Progress): void;
}
