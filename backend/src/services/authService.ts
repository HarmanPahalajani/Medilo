import { randomBytes } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import type { LoginInput, PublicUser, RegisterInput } from "@medilo/shared";
import type { AppConfig } from "../config/env";
import type { Database } from "../db/client";
import { users } from "../db/schema";
import { conflict, forbidden, unauthorized } from "../lib/errors";
import { verifyFirebaseIdToken } from "../lib/firebase-admin";
import { hashPassword, verifyPassword } from "../lib/password";
import { signSession } from "../lib/session";
import { clearCareData } from "../repositories/carePlanRepository";

type UserRow = typeof users.$inferSelect;

export function toPublicUser(row: UserRow): PublicUser {
  return {
    id: row.id,
    fullName: row.fullName,
    email: row.email,
    role: row.role,
    isDemo: row.isDemo,
    consentAt: row.consentAt.toISOString(),
    createdAt: row.createdAt.toISOString(),
  };
}

async function findByEmail(db: Database, email: string): Promise<UserRow | null> {
  const [row] = await db
    .select()
    .from(users)
    .where(sql`lower(${users.email}) = ${email.toLowerCase()}`)
    .limit(1);
  return row ?? null;
}

export async function registerUser(
  db: Database,
  config: AppConfig,
  input: RegisterInput,
): Promise<{ user: PublicUser; token: string }> {
  const existing = await findByEmail(db, input.email);
  if (existing) throw conflict("An account with this email already exists.");
  const passwordHash = await hashPassword(input.password);
  const [row] = await db
    .insert(users)
    .values({
      email: input.email,
      passwordHash,
      fullName: input.fullName,
      role: "patient",
      consentAt: new Date(),
    })
    .returning();
  const user = toPublicUser(row!);
  const token = await signSession({ userId: user.id, role: user.role }, config.jwtSecret);
  return { user, token };
}

export async function loginUser(
  db: Database,
  config: AppConfig,
  input: LoginInput,
): Promise<{ user: PublicUser; token: string }> {
  const row = await findByEmail(db, input.email);
  const stored = row?.passwordHash ?? "scrypt$00$00";
  const valid = await verifyPassword(input.password, stored);
  if (!row || !valid) throw unauthorized("Email or password is incorrect.");
  const user = toPublicUser(row);
  const token = await signSession({ userId: user.id, role: user.role }, config.jwtSecret);
  return { user, token };
}

export async function loginWithFirebase(
  db: Database,
  config: AppConfig,
  idToken: string,
): Promise<{ user: PublicUser; token: string }> {
  let decoded;
  try {
    decoded = await verifyFirebaseIdToken(idToken);
  } catch {
    throw unauthorized("Invalid or expired Google sign-in token. Please try again.");
  }

  const email = decoded.email?.trim().toLowerCase();
  if (!email) {
    throw unauthorized("Your Google account did not provide an email address.");
  }

  const [byUid] = await db
    .select()
    .from(users)
    .where(eq(users.firebaseUid, decoded.uid))
    .limit(1);

  let row: UserRow | undefined = byUid;

  if (!row) {
    const existingByEmail = await findByEmail(db, email);
    if (existingByEmail) {
      if (!decoded.email_verified) {
        throw unauthorized("Please verify your Google email address before linking this account.");
      }
      const [updated] = await db
        .update(users)
        .set({ firebaseUid: decoded.uid, updatedAt: new Date() })
        .where(eq(users.id, existingByEmail.id))
        .returning();
      row = updated;
    } else {
      const displayName =
        typeof decoded.name === "string" && decoded.name.trim().length >= 2
          ? decoded.name.trim().slice(0, 80)
          : email.split("@")[0] || "Medilo User";
      const [inserted] = await db
        .insert(users)
        .values({
          email,
          firebaseUid: decoded.uid,
          passwordHash: `firebase-oauth$${randomBytes(16).toString("hex")}`,
          fullName: displayName,
          role: "patient",
          consentAt: new Date(),
        })
        .onConflictDoUpdate({
          target: users.firebaseUid,
          set: { email, updatedAt: new Date() },
        })
        .returning();
      row = inserted;
    }
  }

  if (!row) throw unauthorized("Could not complete Google sign-in.");
  const user = toPublicUser(row);
  const token = await signSession({ userId: user.id, role: user.role }, config.jwtSecret);
  return { user, token };
}

export async function deleteUserAccount(
  db: Database,
  userId: string,
  password: string,
): Promise<void> {
  const [row] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!row) throw unauthorized();
  if (row.isDemo) {
    throw forbidden(
      "Seeded demo accounts cannot be deleted. Use Clear care data to erase saved items, or create your own account to test full deletion.",
    );
  }
  if (!row.passwordHash.startsWith("firebase-oauth$")) {
    const valid = await verifyPassword(password, row.passwordHash);
    if (!valid) throw unauthorized("Password is incorrect.");
  }
  await db.delete(users).where(eq(users.id, userId));
}

export async function eraseUserCareData(db: Database, userId: string): Promise<void> {
  await clearCareData(db, userId);
}
