import { useRouter } from "expo-router";
import type { CodePurpose } from "@drivenet/schemas";
import { authFlow } from "../flow";
import { toE164 } from "../domain/phone";
import { sendCode } from "./requests";
import { useSubmit } from "./useSubmit";

/** Step 1 of sign-up and reset: text a code and move to the code screen. */
export function useStartFlow(purpose: CodePurpose, next: "/sign-in-code" | "/reset-code") {
  const router = useRouter();
  return useSubmit(async (digits: string, key) => {
    const phone = toE164(digits);
    // Came back to fix nothing: the code just sent to this number still works, so do not ask for another one.
    const current = authFlow.get();
    const waiting = current?.phone === phone && current.purpose === purpose;
    if (waiting && current.resendAt > Date.now()) return router.push(next);
    const sent = await sendCode(phone, purpose, key);
    authFlow.set({ purpose, phone, resendAt: Date.now() + sent.resendAfterSeconds * 1000 });
    router.push(next);
  });
}
