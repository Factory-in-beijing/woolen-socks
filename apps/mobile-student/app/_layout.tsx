import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { fontAssets } from "@/theme/fonts";

// Keep the native splash screen up until the fonts are ready, so the first thing the student sees is
// the finished first screen and not a blank one.
void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts(fontAssets);
  const ready = fontsLoaded || fontError !== null;

  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;
  return (
    <>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerShown: false,
          animation: "slide_from_right",
          // Screens that are not on top stop re-rendering, which keeps the visible one smooth.
          freezeOnBlur: true,
        }}
      />
    </>
  );
}
