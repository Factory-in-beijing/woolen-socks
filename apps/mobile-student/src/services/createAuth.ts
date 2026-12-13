import type { FirebaseApp } from "firebase/app";
import { getAuth, type Auth } from "firebase/auth";

/** In the browser the SDK keeps the session by itself. */
export const createAuth = (app: FirebaseApp): Auth => getAuth(app);
