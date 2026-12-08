import { useRouter } from "expo-router";
import { messages } from "@drivenet/i18n";
import { MessageScreen } from "@/components/MessageScreen";

/** Shown for a link that matches no screen (an old or mistyped deep link). */
export default function NotFoundRoute() {
  const router = useRouter();
  return (
    <MessageScreen
      title={messages.errors.not_found}
      action={{ label: messages.screen.home, onPress: () => router.replace("/") }}
    />
  );
}
