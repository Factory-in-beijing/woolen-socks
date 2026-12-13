# ADR-0004 — Sign-up, log-in and password reset

Status: accepted by the owner, 2026-12-12. (0003 is used on the unmerged branch `claude/final-guide-alignment`.)

## Context

The app design signs students in with a phone number and password, confirmed by an SMS code. Registration also collects an
email, used for reminders and receipts. Firebase Auth has no phone + password method.

## Decision

- **Firebase email + password with a synthetic address** (`<digits>@phone.drivenet.invalid`), so Firebase stores and checks
  passwords. The real email lives on the profile and is not verified.
- **Our own SMS codes** (M1 owns them). Codes and tickets are HMACs of `OTP_SECRET`: nothing secret is written to the database.
- **An account is a profile.** A provider user without one is ignored by the API and replaced at registration.
- **Rules** (`modules/identity/definition.ts`): code valid 5 min, 5 attempts, resend after 60 s, 5 codes per number per day.

Not chosen: custom tokens (we would have to store and check password hashes ourselves), Firebase Phone Auth for codes
(needs a native module and does not cover this flow's password reset in the same way).

## Not yet approved (working assumptions)

- A verified code gives 15 minutes to finish the form. The verification record is kept 48 hours.
- SMS wording is a placeholder.

## Known gaps — before real users

1. No SMS provider (guide ADR #8). Only `OTP_TEST_PHONES` can receive a code.
2. No App Check and no per-IP limit: once SMS is real, codes can be requested for many numbers.
3. After a password reset, an already issued ID token stays valid until it expires (up to an hour).
4. Deployment: the `OTP_SECRET` secret is not yet in Terraform. Not yet run against a real Firebase project; confirm it
   accepts the `.invalid` address.
5. No kill switch for registration, no Incident Center entry for failed jobs.
6. The shared idempotency kernel answers 409 for a reused key with a different body; the guide says 422.
