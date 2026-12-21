import { createRemoteJWKSet, jwtVerify, type JWTPayload } from "jose";
import firebaseConfig from "../../../firebase-applet-config.json";

export interface DecodedFirebaseIdToken {
  uid: string;
  email?: string;
  email_verified?: boolean;
  name?: string;
}

const FIREBASE_JWKS_URL = new URL(
  "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com",
);

const firebaseJwks = createRemoteJWKSet(FIREBASE_JWKS_URL);

export type FirebaseKeyResolver = Parameters<typeof jwtVerify>[1];

export async function verifyFirebaseIdTokenWithKey(
  idToken: string,
  key: FirebaseKeyResolver,
  projectId: string = firebaseConfig.projectId,
): Promise<DecodedFirebaseIdToken> {
  if (!idToken || typeof idToken !== "string") {
    throw new Error("Missing Firebase ID token");
  }

  const issuer = `https://securetoken.google.com/${projectId}`;
  const { payload } = await jwtVerify(idToken, key, {
    algorithms: ["RS256"],
    issuer,
    audience: projectId,
  });

  return extractDecodedToken(payload);
}

function extractDecodedToken(payload: JWTPayload): DecodedFirebaseIdToken {
  const uid = typeof payload.sub === "string" ? payload.sub.trim() : "";
  if (!uid || uid.length > 128) {
    throw new Error("Firebase ID token missing valid subject (uid)");
  }

  const authTime = payload.auth_time;
  if (typeof authTime === "number" && authTime > Math.floor(Date.now() / 1000) + 300) {
    throw new Error("Firebase ID token auth_time is in the future");
  }

  return {
    uid,
    email: typeof payload.email === "string" ? payload.email : undefined,
    email_verified: typeof payload.email_verified === "boolean" ? payload.email_verified : undefined,
    name: typeof payload.name === "string" ? payload.name : undefined,
  };
}

export async function verifyFirebaseIdToken(idToken: string): Promise<DecodedFirebaseIdToken> {
  return verifyFirebaseIdTokenWithKey(idToken, firebaseJwks, firebaseConfig.projectId);
}
