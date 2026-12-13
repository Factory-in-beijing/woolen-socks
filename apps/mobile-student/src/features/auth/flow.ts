import type { CodePurpose } from "@drivenet/schemas";
import { createSharedValue } from "@/state/createSharedValue";

/** What the sign-up and password-reset screens hand to each other. In memory only, never stored. */
export interface AuthFlow {
  purpose: CodePurpose;
  /** +995XXXXXXXXX */
  phone: string;
  /** When a new code may be requested (device time, for the countdown only). */
  resendAt: number;
  ticket?: string;
  password?: string;
  /** The server has finished; only logging in is left if it failed. */
  done?: boolean;
}

export const authFlow = createSharedValue<AuthFlow | null>(null);

export function updateFlow(changes: Partial<AuthFlow>): void {
  const current = authFlow.get();
  if (current) authFlow.set({ ...current, ...changes });
}
