import { err, ok, type Result } from "../../../shared/domain/result.ts";
import { AppError } from "../../../shared/errors.ts";
import { mark } from "../domain/progress.ts";
import type { LearningDeps, Student } from "./deps.ts";

export async function saveTicket(
  deps: LearningDeps,
  student: Student,
  input: { id: number; saved: boolean },
): Promise<Result<{ saved: boolean }>> {
  const ticket = deps.catalog.ticket(input.id);
  if (!ticket) return err(new AppError("not_found", "Ticket not found"));
  return deps.uow.run(async (tx) => {
    const record = await deps.progress.ticket(tx, student, ticket.category, ticket.id);
    const next = mark(record.entry, { saved: input.saved });
    deps.progress.saveTicket(tx, student, ticket.category, record, next);
    return ok({ saved: input.saved });
  });
}
