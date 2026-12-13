import "@/services/crypto";
import { useFonts } from "expo-font";
import { Stack, type ErrorBoundaryProps } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { messages } from "@drivenet/i18n";
import { MessageScreen } from "@/components/MessageScreen";
import { AppProviders } from "@/providers/AppProviders";
import { fontAssets } from "@/theme/fonts";

// Keep the native splash screen up until the fonts are ready, so the first thing the student sees is
// the finished first screen and not a blank one.
void SplashScreen.preventAutoHideAsync();

/** Catches a crash while rendering any screen, so the student gets a way out instead of a blank or frozen app. */
export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
  return (
    <MessageScreen
      title={messages.screen.crashed}
      action={{ label: messages.screen.retry, onPress: () => void retry() }}
    />
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts(fontAssets);
  const ready = fontsLoaded || fontError !== null;

  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;
  return (
    <AppProviders>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerShown: false,
          animation: "slide_from_right",
          // Screens that are not on top stop re-rendering, which keeps the visible one smooth.
          freezeOnBlur: true,
        }}
      />
    </AppProviders>
  );
}
