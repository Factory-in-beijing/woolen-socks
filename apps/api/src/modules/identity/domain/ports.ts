import type { Tx } from "../../../shared/domain/tx.ts";
import type { PrincipalId } from "../../../shared/domain/ids.ts";
import type { Purpose, Verification } from "./verification.ts";

export interface Profile {
  readonly phone: string;
  readonly fullName: string;
  readonly email: string;
}

export interface VerificationRepository {
  get(tx: Tx, key: string): Promise<Verification | undefined>;
  save(tx: Tx, key: string, verification: Verification): void;
}

export interface ProfileRepository {
  get(tx: Tx, id: PrincipalId): Promise<Profile | undefined>;
  /** Create-only: a second profile for the same id aborts the transaction. */
  create(tx: Tx, id: PrincipalId, profile: Profile, createdAt: Date): void;
  /** Only after `get` in the same transaction. */
  update(tx: Tx, id: PrincipalId, profile: Profile, updatedAt: Date): void;
}

/** The identity provider (Firebase Auth) behind a port. All of these are external calls: never inside a transaction. */
export interface IdentityProvider {
  findByPhone(phone: string): Promise<PrincipalId | undefined>;
  create(phone: string, password: string): Promise<PrincipalId>;
  /** Also ends every other session of the account. */
  setPassword(id: PrincipalId, password: string): Promise<void>;
  remove(id: PrincipalId): Promise<void>;
  /** Puts the login address back to the account's own number. */
  restoreLogin(id: PrincipalId, phone: string): Promise<void>;
}

/** Codes and tickets derived from a server secret, so neither is ever stored. */
export interface CodeIssuer {
  keyFor(phone: string): string;
  code(phone: string, sentAt: Date): string;
  codeMatches(phone: string, sentAt: Date, given: string): boolean;
  ticket(key: string, sentAt: Date, purpose: Purpose): string;
  ticketMatches(key: string, sentAt: Date, purpose: Purpose, given: string): boolean;
}
