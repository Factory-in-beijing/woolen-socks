import type { JobHandler } from "../../../shared/jobs/runner.ts";
import type { IdentityDeps } from "./deps.ts";

/** Job handler. A newer code replaces an older one, so a late delivery of an old job sends nothing. */
export const deliverCode =
  (deps: IdentityDeps): JobHandler =>
  async (payload) => {
    const key = String(payload["aggregateId"]);
    const current = await deps.uow.run((tx) => deps.verifications.get(tx, key));
    if (!current || current.sentAt.getTime() !== payload["sentAt"]) return;
    const code = deps.codes.code(current.phone, current.sentAt);
    await deps.sms.send(current.phone, deps.rules.smsText(code));
  };
