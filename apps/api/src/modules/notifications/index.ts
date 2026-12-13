// Public interface of module "notifications" — the only file other modules may import (principle 3).
export const moduleId = "notifications" as const;
export type { SmsSender } from "./domain/ports.ts";
export { TestNumbersSmsSender } from "./infrastructure/test-numbers-sms.ts";
