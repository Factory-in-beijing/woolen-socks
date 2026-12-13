# ADR-0006 — Sign-in in the app: Firebase JS SDK

Status: proposed, 2026-12-13. The owner approved building it.

## Context

The app signs in with phone + password (ADR-0004), needs the session to survive a restart, and needs unique ids for
Idempotency-Key, which React Native does not provide.

## Decision

- **`firebase` 12 (JavaScript SDK), sign-in only.** The app never touches Firestore (principle 4). It works in the
  browser preview and in Expo builds without native configuration files. Version 13 needs Node 24; the project runs 22.
- **`@react-native-async-storage/async-storage`**: the SDK's supported session storage on phones.
- **`expo-crypto`**: `randomUUID` on phones.
- **CORS**: the API allows only the web origins listed in `CORS_ORIGINS`; none by default.

Not chosen: `@react-native-firebase` (native modules and config files, no browser preview), our own token handling.

## Known limits

- The session token is in unencrypted app storage (the SDK's default on React Native).
- Not yet run on a real phone or against a real Firebase project.
- No App Check yet (ADR-0004).

## When to revisit

Push notifications or App Check need native Firebase modules.
