import AsyncStorage from "@react-native-async-storage/async-storage";
import type { FirebaseApp } from "firebase/app";
import * as firebaseAuth from "firebase/auth";

// `getReactNativePersistence` exists only in the React Native build of the SDK and is missing from its types.
const { getReactNativePersistence } = firebaseAuth as unknown as {
  getReactNativePersistence: (storage: typeof AsyncStorage) => firebaseAuth.Persistence;
};

/** Keeps the student signed in between app starts. */
export const createAuth = (app: FirebaseApp): firebaseAuth.Auth =>
  firebaseAuth.initializeAuth(app, { persistence: getReactNativePersistence(AsyncStorage) });
