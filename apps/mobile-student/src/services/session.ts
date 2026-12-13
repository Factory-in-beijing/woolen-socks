import { initializeApp } from "firebase/app";
import {
  connectAuthEmulator,
  signInWithEmailAndPassword,
  signOut as providerSignOut,
  type Auth,
} from "firebase/auth";
import { loginEmailFor } from "@drivenet/schemas";
import { config } from "./config";
import { createAuth } from "./createAuth";

// Created on first use, so screens that need no account start without Firebase.
let instance: Auth | undefined;

function auth(): Auth {
  if (instance) return instance;
  instance = createAuth(initializeApp(config.firebase));
  if (config.authEmulatorUrl) {
    connectAuthEmulator(instance, config.authEmulatorUrl, { disableWarnings: true });
  }
  return instance;
}

/** Log in with what the student knows: the phone number and password (ADR-0004). */
export async function signIn(phone: string, password: string): Promise<void> {
  await signInWithEmailAndPassword(auth(), loginEmailFor(phone), password);
}

/** Forgets the student on this device. Works offline: only the stored session is removed. */
export async function signOut(): Promise<void> {
  await auth().authStateReady();
  await providerSignOut(auth());
}

export const idToken = async (): Promise<string | undefined> => {
  await auth().authStateReady();
  return auth().currentUser?.getIdToken();
};
