import { z } from "zod";

export const assistantMessageSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string().trim().min(1).max(4000),
});

export const assistantRequestSchema = z.object({
  messages: z
    .array(assistantMessageSchema)
    .min(1, "Ask a question to get started")
    .max(12, "Conversation is too long; start a new chat"),
  language: z.enum(["en", "hi"]).default("en"),
});

export type AssistantRequestInput = z.infer<typeof assistantRequestSchema>;

export const guideRequestSchema = z.object({
  query: z.string().trim().min(2, "Describe what you need help with").max(300),
});

export type GuideRequestInput = z.infer<typeof guideRequestSchema>;

export interface AssistantReply {
  answer: string;
  mode: "ai" | "safety" | "unavailable";
  provider: string | null;
  disclaimer: string;
  emergencyNotice: boolean;
  language: "en" | "hi";
}

export interface AssistantStatus {
  available: boolean;
  mode: "ai" | "unavailable";
  provider: string | null;
  model: string | null;
  message: string;
  disclaimer: string;
}

export interface GuideResponse {
  matched: Array<{ slug: string; name: string; reason: string }>;
  steps: string[];
  emergencyNotice: boolean;
  disclaimer: string;
}

export const AI_DISCLAIMER =
  "Swasthya Setu does not diagnose conditions, prescribe medicines, or replace a qualified clinician. For emergencies in India, call 108 (ambulance) or go to the nearest emergency department.";

export const EMERGENCY_NOTICE =
  "Some symptoms can be emergencies. If you or someone else has chest pain, severe breathlessness, heavy bleeding, signs of stroke (face drooping, arm weakness, slurred speech), convulsions, or thoughts of self-harm, call 108 now or go to the nearest hospital emergency department. Do not wait for an online answer.";
