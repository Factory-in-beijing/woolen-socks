import { FieldValue, type Firestore, type Timestamp } from "firebase-admin/firestore";
import type { PrincipalId } from "../../../shared/domain/ids.ts";
import type { Tx } from "../../../shared/domain/tx.ts";
import { firestore } from "../../../shared/infrastructure/firebase.ts";
import { asFirestoreTx } from "../../../shared/infrastructure/firestore-uow.ts";
import type { Profile, ProfileRepository, VerificationRepository } from "../domain/ports.ts";
import type { Verification } from "../domain/verification.ts";

type VerificationDoc = Omit<Verification, "sentAt" | "verifiedAt" | "consumedAt" | "claimedAt"> & {
  sentAt: Timestamp;
  verifiedAt: Timestamp | null;
  consumedAt: Timestamp | null;
  claimedAt?: Timestamp | null;
};

/** `phoneVerifications/{hash of phone}`: short-lived, removed by the TTL policy on `purgeAt`. */
export class FirestoreVerificationRepository implements VerificationRepository {
  constructor(
    private readonly db: Firestore,
    private readonly retentionHours: number,
  ) {}

  private ref(key: string) {
    return this.db.collection("phoneVerifications").doc(key);
  }

  async get(tx: Tx, key: string): Promise<Verification | undefined> {
    const data = (await asFirestoreTx(tx).get(this.ref(key))).data() as VerificationDoc | undefined;
    if (!data) return undefined;
    return {
      phone: data.phone,
      purpose: data.purpose,
      sentAt: data.sentAt.toDate(),
      attemptsUsed: data.attemptsUsed,
      day: data.day,
      sentThatDay: data.sentThatDay,
      verifiedAt: data.verifiedAt?.toDate() ?? null,
      consumedAt: data.consumedAt?.toDate() ?? null,
      claimedAt: data.claimedAt?.toDate() ?? null,
      definitionVersion: data.definitionVersion,
    };
  }

  save(tx: Tx, key: string, verification: Verification): void {
    const purgeAt = new Date(verification.sentAt.getTime() + this.retentionHours * 3_600_000);
    asFirestoreTx(tx).set(this.ref(key), {
      ...verification,
      id: key,
      workspaceId: null,
      schemaVersion: 1,
      version: verification.sentThatDay,
      createdAt: verification.sentAt,
      updatedAt: verification.consumedAt ?? verification.verifiedAt ?? verification.sentAt,
      purgeAt,
    });
  }
}

/** `users/{uid}`, owned by M1. */
export class FirestoreProfileRepository implements ProfileRepository {
  constructor(private readonly db: Firestore) {}

  private ref(id: PrincipalId) {
    return this.db.collection("users").doc(id);
  }

  async get(tx: Tx, id: PrincipalId): Promise<Profile | undefined> {
    const data = (await asFirestoreTx(tx).get(this.ref(id))).data();
    return data
      ? { phone: data["phone"], fullName: data["fullName"], email: data["email"] }
      : undefined;
  }

  create(tx: Tx, id: PrincipalId, profile: Profile, createdAt: Date): void {
    asFirestoreTx(tx).create(this.ref(id), {
      ...profile,
      id,
      workspaceId: null,
      schemaVersion: 1,
      version: 1,
      createdAt,
      updatedAt: createdAt,
    });
  }

  update(tx: Tx, id: PrincipalId, profile: Profile, updatedAt: Date): void {
    asFirestoreTx(tx).update(this.ref(id), {
      fullName: profile.fullName,
      email: profile.email,
      version: FieldValue.increment(1),
      updatedAt,
    });
  }
}

export const firestoreIdentityRepositories = (retentionHours: number) => ({
  verifications: new FirestoreVerificationRepository(firestore(), retentionHours),
  profiles: new FirestoreProfileRepository(firestore()),
});
