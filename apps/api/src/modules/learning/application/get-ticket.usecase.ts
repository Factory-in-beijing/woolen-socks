import { err, ok, type Result } from "../../../shared/domain/result.ts";
import { AppError } from "../../../shared/errors.ts";
import type { LearningDeps, Student } from "./deps.ts";
import { ticketView } from "./views.ts";

export async function getTicket(
  deps: LearningDeps,
  student: Student,
  id: number,
): Promise<Result<ReturnType<typeof ticketView>>> {
  const ticket = deps.catalog.ticket(id);
  if (!ticket) return err(new AppError("not_found", "Ticket not found"));
  const progress = await deps.uow.read((tx) => deps.progress.tickets(tx, student, ticket.category));
  return ok(ticketView(ticket, progress.entries[String(id)]));
}
