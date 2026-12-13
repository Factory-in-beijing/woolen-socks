import { randomUUID } from "expo-crypto";

// The shared API client makes idempotency and trace ids with `crypto.randomUUID`, which React Native lacks.
const scope = globalThis as { crypto?: { randomUUID?: () => string } };
scope.crypto ??= {};
scope.crypto.randomUUID ??= randomUUID;
