import { err, ok, type Result } from "../../../shared/domain/result.ts";
import { AppError } from "../../../shared/errors.ts";
import {
  claim,
  isTicketOpen,
  ownsClaim,
  type Purpose,
  type Verification,
} from "../domain/verification.ts";
import type { IdentityDeps } from "./deps.ts";
import { rejected } from "./rejections.ts";

export interface Ticket {
  readonly key: string;
  readonly mac: string;
}

export function parseTicket(ticket: string): Ticket {
  const [key = "", mac = ""] = ticket.split(".");
  // A malformed key must not reach a document path.
  return { key: /^[a-f0-9]{64}$/.test(key) ? key : "invalid", mac };
}

export function checkTicket(
  deps: IdentityDeps,
  current: Verification | undefined,
  ticket: Ticket,
  purpose: Purpose,
): Result<Verification> {
  const valid =
    current !== undefined &&
    isTicketOpen(current, purpose, deps.clock.now(), deps.rules) &&
    deps.codes.ticketMatches(ticket.key, current.sentAt, purpose, ticket.mac);
  return valid ? ok(current) : err(rejected("ticket", "expired"));
}

/**
 * Takes a valid ticket for this request only. Account changes call the identity provider, which cannot be part of a
 * transaction, so two requests must never run them side by side.
 */
export async function claimTicket(
  deps: IdentityDeps,
  ticket: Ticket,
  purpose: Purpose,
): Promise<Result<Verification>> {
  return deps.uow.run(async (tx) => {
    const current = await deps.verifications.get(tx, ticket.key);
    const valid = checkTicket(deps, current, ticket, purpose);
    if (!valid.ok) return valid;
    const claimed = claim(valid.value, deps.clock.now(), deps.rules);
    if (claimed.ok) deps.verifications.save(tx, ticket.key, claimed.value);
    return claimed;
  });
}

/** Checks, inside the transaction that finishes the operation, that the ticket is still this request's. */
export function checkClaim(
  deps: IdentityDeps,
  current: Verification | undefined,
  ticket: Ticket,
  claimed: Verification,
): Result<Verification> {
  const valid = checkTicket(deps, current, ticket, claimed.purpose);
  if (!valid.ok || ownsClaim(valid.value, claimed)) return valid;
  return err(new AppError("idempotency_conflict", "This request is already being processed"));
}

/** After a provider failure, so the student's retry does not have to wait. */
export async function releaseTicket(
  deps: IdentityDeps,
  ticket: Ticket,
  claimed: Verification,
): Promise<void> {
  await deps.uow.run(async (tx) => {
    const current = await deps.verifications.get(tx, ticket.key);
    if (!current || !ownsClaim(current, claimed)) return;
    deps.verifications.save(tx, ticket.key, { ...current, claimedAt: null });
  });
}

/** Runs the provider part of a claimed operation, giving the ticket back if it fails. */
export async function withTicket<T>(
  deps: IdentityDeps,
  ticket: Ticket,
  claimed: Verification,
  work: () => Promise<T>,
): Promise<T> {
  try {
    return await work();
  } catch (error) {
    // The provider's failure is the one worth reporting; an unreleased claim lapses by itself.
    await releaseTicket(deps, ticket, claimed).catch(() => undefined);
    throw error;
  }
}
