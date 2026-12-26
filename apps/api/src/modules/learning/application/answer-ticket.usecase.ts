import type { Schemas } from "./contract.ts";
import { err, ok, type Result } from "../../../shared/domain/result.ts";
import { AppError } from "../../../shared/errors.ts";
import { recordAnswer } from "../domain/progress.ts";
import type { LearningDeps, Student } from "./deps.ts";
import { three } from "./views.ts";

/** Practising one ticket. Every answer counts; a retried request is deduplicated by its Idempotency-Key. */
export async function answerTicket(
  deps: LearningDeps,
  student: Student,
  input: { id: number; choice: number },
): Promise<Result<Schemas["TicketVerdict"]>> {
  const ticket = deps.catalog.ticket(input.id);
  if (!ticket) return err(new AppError("not_found", "Ticket not found"));
  const correct = ticket.right === input.choice;
  return deps.uow.run(async (tx) => {
    const record = await deps.progress.ticket(tx, student, ticket.category, ticket.id);
    const next = recordAnswer(record.entry, correct, deps.rules.mistakes.rightInARowToClear);
    deps.progress.saveTicket(tx, student, ticket.category, record, next);
    return ok({ correct, rightChoice: ticket.right, explanation: three(ticket.explanation) });
  });
}
