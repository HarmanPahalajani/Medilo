"use client";

import { getApps, initializeApp, type FirebaseApp } from "@firebase/app";
import { getAuth, GoogleAuthProvider, signInWithPopup, type Auth } from "@firebase/auth";
import firebaseConfig from "../../../firebase-applet-config.json";

let cachedApp: FirebaseApp | null = null;
let cachedAuth: Auth | null = null;

export function getFirebaseClient(): { app: FirebaseApp; auth: Auth } {
  if (!cachedApp) {
    cachedApp = getApps()[0] ?? initializeApp(firebaseConfig);
  }
  if (!cachedAuth) {
    cachedAuth = getAuth(cachedApp);
  }
  return { app: cachedApp, auth: cachedAuth };
}

export async function signInWithGooglePopup(): Promise<{ idToken: string }> {
  const { auth } = getFirebaseClient();
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  const credential = await signInWithPopup(auth, provider);
  const idToken = await credential.user.getIdToken();
  return { idToken };
}
