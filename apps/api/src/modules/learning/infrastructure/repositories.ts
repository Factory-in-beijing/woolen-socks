import type { Firestore, Timestamp } from "firebase-admin/firestore";
import type { LicenceCategory } from "@drivenet/schemas";
import type { Clock } from "../../../shared/clock.ts";
import type { PrincipalId } from "../../../shared/domain/ids.ts";
import type { Tx } from "../../../shared/domain/tx.ts";
import { firestore } from "../../../shared/infrastructure/firebase.ts";
import { asFirestoreTx } from "../../../shared/infrastructure/firestore-uow.ts";
import type { ActivePointer, ProgressRepository, QuickTestRepository } from "../domain/ports.ts";
import { emptyProgress, type Progress } from "../domain/progress.ts";
import {
  correctCount,
  mistakeCount,
  type FinishedTest,
  type QuickTest,
} from "../domain/quick-test.ts";

type QuickTestDoc = Omit<QuickTest, "startedAt" | "deadline" | "finishedAt"> & {
  startedAt: Timestamp;
  deadline: Timestamp;
  finishedAt?: Timestamp;
};

/** Stored beside a finished test so the history can be read without its questions. */
const SUMMARY_FIELDS = [
  "id",
  "status",
  "failReason",
  "startedAt",
  "finishedAt",
  "questionCount",
  "mistakes",
  "correct",
] as const satisfies readonly (keyof FinishedTest)[];

type FinishedTestDoc = Omit<FinishedTest, "startedAt" | "finishedAt"> & {
  startedAt: Timestamp;
  finishedAt: Timestamp;
};

const summaryOf = (test: QuickTest) => ({
  questionCount: test.questions.length,
  mistakes: mistakeCount(test),
  correct: correctCount(test),
});

const toQuickTest = (data: QuickTestDoc): QuickTest => ({
  id: data.id,
  userId: data.userId,
  category: data.category,
  contentVersion: data.contentVersion,
  definitionVersion: data.definitionVersion,
  rules: data.rules,
  // Firestore has no nested arrays, but arrays inside the question maps are fine.
  questions: data.questions,
  answers: data.answers,
  status: data.status,
  failReason: data.failReason,
  startedAt: data.startedAt.toDate(),
  deadline: data.deadline.toDate(),
  finishedAt: data.finishedAt?.toDate() ?? null,
  version: data.version,
});

/** `quickTests/{id}` plus `quickTestActive/{uid}`, the pointer to the one open test. */
export class FirestoreQuickTestRepository implements QuickTestRepository {
  constructor(
    private readonly db: Firestore,
    private readonly clock: Clock,
  ) {}

  private ref(id: string) {
    return this.db.collection("quickTests").doc(id);
  }

  async get(tx: Tx, id: string): Promise<QuickTest | undefined> {
    const data = (await asFirestoreTx(tx).get(this.ref(id))).data() as QuickTestDoc | undefined;
    return data && toQuickTest(data);
  }

  save(tx: Tx, test: QuickTest): void {
    const { finishedAt, ...rest } = test;
    // `finishedAt` is stored only for passed and failed tests: the history query is ordered by it,
    // so open and abandoned tests never appear there.
    const counted = test.status === "passed" || test.status === "failed";
    asFirestoreTx(tx).set(this.ref(test.id), {
      ...rest,
      ...(counted && finishedAt ? { finishedAt, ...summaryOf(test) } : {}),
      workspaceId: null,
      schemaVersion: 1,
      createdAt: test.startedAt,
      updatedAt: finishedAt ?? test.startedAt,
    });
  }

  private activeRef(userId: PrincipalId) {
    return this.db.collection("quickTestActive").doc(userId);
  }

  async active(tx: Tx, userId: PrincipalId): Promise<ActivePointer | undefined> {
    const data = (await asFirestoreTx(tx).get(this.activeRef(userId))).data();
    return data
      ? {
          testId: data["testId"],
          version: data["version"],
          createdAt: (data["createdAt"] as Timestamp).toDate(),
        }
      : undefined;
  }

  setActive(
    tx: Tx,
    userId: PrincipalId,
    testId: string,
    previous: ActivePointer | undefined,
  ): void {
    const now = this.clock.now();
    asFirestoreTx(tx).set(this.activeRef(userId), {
      testId,
      id: userId,
      userId,
      workspaceId: null,
      schemaVersion: 1,
      version: (previous?.version ?? 0) + 1,
      createdAt: previous?.createdAt ?? now,
      updatedAt: now,
    });
  }

  async finished(userId: PrincipalId, limit: number): Promise<FinishedTest[]> {
    const snapshot = await this.db
      .collection("quickTests")
      .where("userId", "==", userId)
      .orderBy("finishedAt", "desc")
      .limit(limit)
      .select(...SUMMARY_FIELDS)
      .get();
    return snapshot.docs.map((doc) => {
      const data = doc.data() as FinishedTestDoc;
      return { ...data, startedAt: data.startedAt.toDate(), finishedAt: data.finishedAt.toDate() };
    });
  }
}

/** `ticketProgress/{uid}_{category}` and `signProgress/{uid}`. */
export class FirestoreProgressRepository implements ProgressRepository {
  constructor(
    private readonly db: Firestore,
    private readonly clock: Clock,
  ) {}

  private ticketRef(userId: PrincipalId, category: LicenceCategory) {
    return this.db.collection("ticketProgress").doc(`${userId}_${category}`);
  }

  private signRef(userId: PrincipalId) {
    return this.db.collection("signProgress").doc(userId);
  }

  private async read(tx: Tx, ref: FirebaseFirestore.DocumentReference): Promise<Progress> {
    const data = (await asFirestoreTx(tx).get(ref)).data();
    return data
      ? {
          entries: data["entries"],
          version: data["version"],
          createdAt: (data["createdAt"] as Timestamp).toDate(),
        }
      : emptyProgress;
  }

  private write(
    tx: Tx,
    ref: FirebaseFirestore.DocumentReference,
    userId: PrincipalId,
    progress: Progress,
  ): void {
    const now = this.clock.now();
    asFirestoreTx(tx).set(ref, {
      ...progress,
      id: ref.id,
      userId,
      workspaceId: null,
      schemaVersion: 1,
      createdAt: progress.createdAt ?? now,
      updatedAt: now,
    });
  }

  tickets(tx: Tx, userId: PrincipalId, category: LicenceCategory): Promise<Progress> {
    return this.read(tx, this.ticketRef(userId, category));
  }

  saveTickets(tx: Tx, userId: PrincipalId, category: LicenceCategory, progress: Progress): void {
    this.write(tx, this.ticketRef(userId, category), userId, progress);
  }

  signs(tx: Tx, userId: PrincipalId): Promise<Progress> {
    return this.read(tx, this.signRef(userId));
  }

  saveSigns(tx: Tx, userId: PrincipalId, progress: Progress): void {
    this.write(tx, this.signRef(userId), userId, progress);
  }
}

export const firestoreLearningRepositories = (clock: Clock) => ({
  quickTests: new FirestoreQuickTestRepository(firestore(), clock),
  progress: new FirestoreProgressRepository(firestore(), clock),
});
