import type { CodeRules } from "./domain/verification.ts";

/** Product rules of sign-up and password reset. Change a number here and raise `version` (principle 12). */
export const IDENTITY_DEFINITION: CodeRules & { readonly smsText: (code: string) => string } = {
  version: 1,
  // Approved by the owner on 2026-12-12 (ADR-0003).
  codeTtlSeconds: 5 * 60,
  maxAttempts: 5,
  resendAfterSeconds: 60,
  sendsPerDay: 5,
  // Working assumptions, not yet approved: time to finish the form after the code, and how long the record is kept.
  ticketTtlSeconds: 15 * 60,
  retentionHours: 48,
  /** Longer than the identity-provider calls can take. Working assumption. */
  claimSeconds: 120,
  // Placeholder wording until the owner supplies the SMS text.
  smsText: (code) => `DriveNet code: ${code}`,
};
