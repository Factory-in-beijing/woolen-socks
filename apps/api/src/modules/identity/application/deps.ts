import type { SmsSender } from "../../notifications/index.ts";
import type { RunnerDeps } from "../../../shared/jobs/runner.ts";
import type {
  CodeIssuer,
  IdentityProvider,
  ProfileRepository,
  VerificationRepository,
} from "../domain/ports.ts";
import type { CodeRules } from "../domain/verification.ts";

export type IdentityDeps = Pick<RunnerDeps, "uow" | "store" | "dispatcher" | "clock" | "logger"> & {
  readonly verifications: VerificationRepository;
  readonly profiles: ProfileRepository;
  readonly identity: IdentityProvider;
  readonly codes: CodeIssuer;
  readonly sms: SmsSender;
  readonly rules: CodeRules & { readonly smsText: (code: string) => string };
};
