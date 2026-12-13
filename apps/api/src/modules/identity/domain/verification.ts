import { err, ok, type Result } from "../../../shared/domain/result.ts";
import { AppError } from "../../../shared/errors.ts";

export type Purpose = "signup" | "reset";

export interface CodeRules {
  readonly version: number;
  readonly codeTtlSeconds: number;
  readonly maxAttempts: number;
  readonly resendAfterSeconds: number;
  readonly sendsPerDay: number;
  readonly ticketTtlSeconds: number;
  readonly retentionHours: number;
  /** How long one request may hold a ticket while it talks to the identity provider. */
  readonly claimSeconds: number;
}

/** The one live code of a phone number. The code itself is never stored: it is derived from a server secret. */
export interface Verification {
  readonly phone: string;
  readonly purpose: Purpose;
  readonly sentAt: Date;
  readonly attemptsUsed: number;
  /** Asia/Tbilisi business date of `sentAt`; `sentThatDay` counts within it. */
  readonly day: string;
  readonly sentThatDay: number;
  readonly verifiedAt: Date | null;
  readonly consumedAt: Date | null;
  /** Set while a registration or password reset is running on this ticket. */
  readonly claimedAt: Date | null;
  readonly definitionVersion: number;
}

/** Georgia is UTC+4 all year (principle 14). */
const tbilisiDay = (at: Date): string =>
  new Date(at.getTime() + 4 * 3_600_000).toISOString().slice(0, 10);

const secondsBetween = (from: Date, to: Date): number => (to.getTime() - from.getTime()) / 1000;

export function nextSend(
  previous: Verification | undefined,
  phone: string,
  purpose: Purpose,
  now: Date,
  rules: CodeRules,
): Result<Verification> {
  if (previous && secondsBetween(previous.sentAt, now) < rules.resendAfterSeconds) {
    return err(new AppError("rate_limited", "Wait before asking for another code"));
  }
  const day = tbilisiDay(now);
  const sentThatDay = previous?.day === day ? previous.sentThatDay + 1 : 1;
  if (sentThatDay > rules.sendsPerDay) {
    return err(new AppError("rate_limited", "Too many codes for this number today"));
  }
  return ok({
    phone,
    purpose,
    sentAt: now,
    attemptsUsed: 0,
    day,
    sentThatDay,
    verifiedAt: null,
    consumedAt: null,
    claimedAt: null,
    definitionVersion: rules.version,
  });
}

export type CodeCheck =
  | { readonly outcome: "ok" | "incorrect"; readonly next: Verification }
  /** No usable code: the student has to ask for a new one. */
  | { readonly outcome: "expired" | "locked" };

export function checkCode(
  current: Verification | undefined,
  purpose: Purpose,
  matches: boolean,
  now: Date,
  rules: CodeRules,
): CodeCheck {
  if (!current || current.purpose !== purpose || current.consumedAt) return { outcome: "expired" };
  if (secondsBetween(current.sentAt, now) >= rules.codeTtlSeconds) return { outcome: "expired" };
  if (current.attemptsUsed >= rules.maxAttempts) return { outcome: "locked" };
  if (!matches) {
    return { outcome: "incorrect", next: { ...current, attemptsUsed: current.attemptsUsed + 1 } };
  }
  return { outcome: "ok", next: { ...current, verifiedAt: current.verifiedAt ?? now } };
}

export function isTicketOpen(
  current: Verification,
  purpose: Purpose,
  now: Date,
  rules: CodeRules,
): boolean {
  return (
    current.purpose === purpose &&
    current.verifiedAt !== null &&
    current.consumedAt === null &&
    secondsBetween(current.verifiedAt, now) < rules.ticketTtlSeconds
  );
}

/** False when the claim lapsed and another request took the ticket over. */
export const ownsClaim = (current: Verification, claimed: Verification): boolean =>
  current.claimedAt?.getTime() === claimed.claimedAt?.getTime();

/** Marks the ticket as in use. A crashed request frees it by itself after `claimSeconds`. */
export function claim(current: Verification, now: Date, rules: CodeRules): Result<Verification> {
  if (current.claimedAt && secondsBetween(current.claimedAt, now) < rules.claimSeconds) {
    return err(new AppError("idempotency_conflict", "This request is already being processed"));
  }
  return ok({ ...current, claimedAt: now });
}
