/**
 * Public build settings (EXPO_PUBLIC_* are compiled into the app, so nothing secret belongs here).
 * A development build with no Firebase key talks to the local emulators; see `.env.example`. A release build never
 * does so by itself.
 */
const apiKey = process.env.EXPO_PUBLIC_FIREBASE_API_KEY;

const LOCAL_AUTH_EMULATOR = "http://127.0.0.1:9099";

export const config = {
  apiBaseUrl: process.env.EXPO_PUBLIC_API_BASE_URL ?? "http://localhost:8080",
  /** How long a server call may take before the screen gives up. Working assumption. */
  requestTimeoutMs: 15_000,
  firebase: {
    apiKey: apiKey ?? "demo-key",
    projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID ?? "demo-drivenet",
    authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN ?? "demo-drivenet.firebaseapp.com",
    appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID ?? "demo-app",
  },
  /** Set for a local run; absent when a real project is configured. */
  authEmulatorUrl:
    process.env.EXPO_PUBLIC_AUTH_EMULATOR_URL ??
    (__DEV__ && !apiKey ? LOCAL_AUTH_EMULATOR : undefined),
} as const;
