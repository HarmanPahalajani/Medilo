export const AI_RUNTIME_CONFIG = {
  timeoutMs: 25_000,
  maxTokens: 650,
  temperature: 0.3,
  maxRetries: 1,
} as const;

export interface SafeChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

/**
 * Ensures exactly one system message appears first and no reasoning-only
 * parameters are forwarded to OpenAI-compatible endpoints.
 */
export function normalizeChatMessages(
  systemPrompt: string,
  messages: Array<{ role: "user" | "assistant"; content: string }>,
): SafeChatMessage[] {
  return [
    { role: "system", content: systemPrompt },
    ...messages.map((m) => ({
      role: m.role,
      content: m.content.trim(),
    })),
  ];
}
