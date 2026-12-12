import { OtpCodeScreen } from "@/features/auth/screens/OtpCodeScreen";

// Sign-up: phone number → code → password → profile (4 steps).
export default function SignInCodeRoute() {
  return <OtpCodeScreen backTo="/sign-in" continueTo="/sign-up-password" stepCount={4} />;
}
