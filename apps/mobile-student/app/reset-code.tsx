import { OtpCodeScreen } from "@/features/auth/screens/OtpCodeScreen";

// Password reset: phone number → code → new password (3 steps).
export default function ResetCodeRoute() {
  return <OtpCodeScreen backTo="/forgot-password" continueTo="/new-password" stepCount={3} />;
}
