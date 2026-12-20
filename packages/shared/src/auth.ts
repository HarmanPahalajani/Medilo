import { z } from "zod";
import { USER_ROLES } from "./enums";

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .pipe(z.email("Enter a valid email address"));

export const passwordSchema = z
  .string()
  .min(8, "Use at least 8 characters")
  .max(72, "Use at most 72 characters");

export const registerSchema = z.object({
  fullName: z.string().trim().min(2, "Enter your name").max(80, "Name is too long"),
  email: emailSchema,
  password: passwordSchema,
  consent: z.literal(true, { message: "Consent is required to create an account" }),
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Enter your password").max(72),
});

export const deleteAccountSchema = z.object({
  password: z.string().min(1, "Enter your password to confirm").max(72),
  confirm: z.literal("DELETE", { message: "Type DELETE to confirm" }),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type DeleteAccountInput = z.infer<typeof deleteAccountSchema>;

export interface PublicUser {
  id: string;
  fullName: string;
  email: string;
  role: (typeof USER_ROLES)[number];
  isDemo: boolean;
  consentAt: string;
  createdAt: string;
}
