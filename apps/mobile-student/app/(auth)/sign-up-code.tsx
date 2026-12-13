import { OtpCodeScreen } from "@/features/auth/screens/OtpCodeScreen";

// Sign-up: phone number → code → password → profile (4 steps).
export default function SignUpCodeRoute() {
  return <OtpCodeScreen backTo="/sign-up" continueTo="/sign-up-password" stepCount={4} />;
}
