import { Redirect } from "expo-router";

// Log-in is phone number and password (ADR-0004); no screen leads here any more.
export default function LogInCodeRoute() {
  return <Redirect href="/log-in" />;
}
