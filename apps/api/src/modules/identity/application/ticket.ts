import { err, ok, type Result } from "../../../shared/domain/result.ts";
import { isTicketOpen, type Purpose, type Verification } from "../domain/verification.ts";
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

export async function readTicket(
  deps: IdentityDeps,
  ticket: Ticket,
  purpose: Purpose,
): Promise<Result<Verification>> {
  const current = await deps.uow.run((tx) => deps.verifications.get(tx, ticket.key));
  return checkTicket(deps, current, ticket, purpose);
}
