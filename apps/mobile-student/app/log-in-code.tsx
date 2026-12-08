import { OtpCodeScreen } from "@/features/auth/screens/OtpCodeScreen";

// Log-in: phone number → code (2 steps), then straight into the app.
export default function LogInCodeRoute() {
  return <OtpCodeScreen backTo="/log-in" continueTo="/home-signed-in" stepCount={2} />;
}
