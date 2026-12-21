import { generateKeyPair, SignJWT } from "jose";
import { describe, expect, it } from "vitest";
import { verifyFirebaseIdTokenWithKey } from "../src/lib/firebase-admin";

describe("Firebase ID token verification via jose", () => {
  it("verifies a valid RS256 Firebase token and extracts uid, email, and name", async () => {
    const { publicKey, privateKey } = await generateKeyPair("RS256");
    const projectId = "medilo-test-project";
    const now = Math.floor(Date.now() / 1000);

    const token = await new SignJWT({
      email: "patient@medilo.demo",
      email_verified: true,
      name: "Aarav Sharma",
      auth_time: now - 10,
    })
      .setProtectedHeader({ alg: "RS256", kid: "test-key" })
      .setIssuer(`https://securetoken.google.com/${projectId}`)
      .setAudience(projectId)
      .setSubject("firebase-uid-123")
      .setIssuedAt(now - 10)
      .setExpirationTime(now + 3600)
      .sign(privateKey);

    const decoded = await verifyFirebaseIdTokenWithKey(token, publicKey, projectId);
    expect(decoded).toEqual({
      uid: "firebase-uid-123",
      email: "patient@medilo.demo",
      email_verified: true,
      name: "Aarav Sharma",
    });
  });

  it("rejects tokens with wrong audience, wrong issuer, or missing subject", async () => {
    const { publicKey, privateKey } = await generateKeyPair("RS256");
    const projectId = "medilo-test-project";
    const now = Math.floor(Date.now() / 1000);

    const wrongAudToken = await new SignJWT({ email: "a@b.com" })
      .setProtectedHeader({ alg: "RS256" })
      .setIssuer(`https://securetoken.google.com/${projectId}`)
      .setAudience("other-project")
      .setSubject("uid-1")
      .setIssuedAt(now)
      .setExpirationTime(now + 300)
      .sign(privateKey);

    await expect(
      verifyFirebaseIdTokenWithKey(wrongAudToken, publicKey, projectId),
    ).rejects.toThrow();

    const missingSubToken = await new SignJWT({ email: "a@b.com" })
      .setProtectedHeader({ alg: "RS256" })
      .setIssuer(`https://securetoken.google.com/${projectId}`)
      .setAudience(projectId)
      .setIssuedAt(now)
      .setExpirationTime(now + 300)
      .sign(privateKey);

    await expect(
      verifyFirebaseIdTokenWithKey(missingSubToken, publicKey, projectId),
    ).rejects.toThrow(/subject/);
  });
});
