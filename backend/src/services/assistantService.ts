import type {
  AssistantReply,
  AssistantStatus,
  AssistantRequestInput,
} from "@medilo/shared";
import {
  AI_DISCLAIMER,
  AI_DISCLAIMER_HI,
  EMERGENCY_NOTICE,
  EMERGENCY_NOTICE_HI,
} from "@medilo/shared";
import type { AppConfig } from "../config/env";
import { AppError } from "../lib/errors";
import { detectEmergency } from "./navigationGuide";

export const MAX_AI_CALLS_PER_DAY = 250;
export const MAX_AI_CALLS_PER_IP_PER_DAY = 15;

interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface AssistantProvider {
  readonly name: string;
  readonly model: string;
  complete(messages: ChatMessage[]): Promise<string>;
}

const SYSTEM_PROMPT = `You are Medilo's healthcare navigation assistant for people in India, including Tier 2 and Tier 3 cities.

Strict rules:
- You do not diagnose conditions, interpret test results, prescribe medicines, recommend doses, or guarantee treatment outcomes.
- You help users understand which specialty or service may be relevant, what questions to ask a clinician, how to prepare for appointments, and how to compare indicative costs.
- Never invent prices, provider names, availability, or medical facts. If prices are relevant, point users to the in-app cost estimator and say prices are indicative.
- If the user describes a possible emergency (chest pain, severe breathlessness, heavy bleeding, stroke signs, convulsions, self-harm), tell them to call 108 or 112 or go to the nearest emergency department immediately.
- Keep answers concise, calm, and practical. Use plain language. Reply in the same language as the user's latest message (English or Hindi). If the user writes Hindi in Latin script, reply in simple Hindi (Devanagari or Latin script as appropriate).
- Do not ask for or repeat sensitive personal health details that are not needed. Never ask for ID numbers, financial details, or passwords.
- End with a short reminder that this is navigation help, not medical advice, when giving health-related suggestions.`;

class OpenAICompatibleProvider implements AssistantProvider {
  readonly name = "openai-compatible";
  readonly model: string;
  private readonly apiKey: string;
  private readonly baseUrl: string;

  constructor(apiKey: string, baseUrl: string, model: string) {
    this.apiKey = apiKey;
    this.baseUrl = baseUrl;
    this.model = model;
  }

  async complete(messages: ChatMessage[]): Promise<string> {
    const response = await fetch(`${this.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        model: this.model,
        messages,
        temperature: 0.3,
        max_tokens: 650,
      }),
      signal: AbortSignal.timeout(25_000),
    });

    if (!response.ok) {
      throw new AppError(
        502,
        "AI_UPSTREAM_ERROR",
        "The assistant provider could not answer right now. Please try again later.",
      );
    }

    const payload = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = payload.choices?.[0]?.message?.content?.trim();
    if (!content) {
      throw new AppError(
        502,
        "AI_EMPTY_RESPONSE",
        "The assistant returned an empty response. Please try again.",
      );
    }
    return content;
  }
}

export interface AssistantService {
  status(): AssistantStatus;
  reply(input: AssistantRequestInput, clientIp?: string): Promise<AssistantReply>;
}

export function createAssistantService(config: AppConfig): AssistantService {
  const provider: AssistantProvider | null = config.ai.apiKey
    ? new OpenAICompatibleProvider(config.ai.apiKey, config.ai.baseUrl, config.ai.model)
    : null;

  let activeDay = new Date().toISOString().slice(0, 10);
  let globalDailyCount = 0;
  const ipDailyCounts = new Map<string, number>();

  function rollDayIfNeeded(): void {
    const today = new Date().toISOString().slice(0, 10);
    if (today !== activeDay) {
      activeDay = today;
      globalDailyCount = 0;
      ipDailyCounts.clear();
    }
  }

  return {
    status(): AssistantStatus {
      if (!provider) {
        return {
          available: false,
          mode: "unavailable",
          provider: null,
          model: null,
          message:
            "The AI assistant is not configured in this environment. Provider search, the cost estimator and the rule-based care guide still work, and no AI response will be simulated.",
          disclaimer: AI_DISCLAIMER,
        };
      }
      return {
        available: true,
        mode: "ai",
        provider: provider.name,
        model: provider.model,
        message: `Connected to ${provider.name} (${provider.model}). Responses are navigation help only.`,
        disclaimer: AI_DISCLAIMER,
      };
    },

    async reply(input: AssistantRequestInput, clientIp = "127.0.0.1"): Promise<AssistantReply> {
      const latestUserMessage =
        [...input.messages].reverse().find((message) => message.role === "user")?.content ?? "";

      const hi = input.language === "hi";
      const disclaimer = hi ? AI_DISCLAIMER_HI : AI_DISCLAIMER;

      if (detectEmergency(latestUserMessage)) {
        return {
          answer: hi ? EMERGENCY_NOTICE_HI : EMERGENCY_NOTICE,
          mode: "safety",
          provider: null,
          disclaimer,
          emergencyNotice: true,
          language: input.language,
        };
      }

      if (!provider) {
        throw new AppError(
          503,
          "ASSISTANT_UNAVAILABLE",
          hi
            ? "AI सहायक इस समय कॉन्फ़िगर नहीं है। कृपया मार्गदर्शक सेवा या अस्पताल खोज का उपयोग करें।"
            : "The AI assistant is not configured. Use the guided specialty finder or browse providers instead.",
          { mode: "unavailable" },
        );
      }

      rollDayIfNeeded();
      const ipCount = ipDailyCounts.get(clientIp) ?? 0;
      if (globalDailyCount >= MAX_AI_CALLS_PER_DAY || ipCount >= MAX_AI_CALLS_PER_IP_PER_DAY) {
        throw new AppError(
          429,
          "AI_DAILY_QUOTA_REACHED",
          hi
            ? "दैनिक AI सहायक सीमा पूरी हो गई है। कृपया नीचे दिए गए मार्गदर्शक या खर्च अनुमानक का उपयोग करें।"
            : "Daily AI assistant limit reached. Use the offline guided specialty finder or cost estimator right below.",
        );
      }

      globalDailyCount += 1;
      ipDailyCounts.set(clientIp, ipCount + 1);

      const languageRule = hi
        ? "\n\nCRITICAL: The user's interface language is Hindi. Reply strictly in clear, simple Hindi (Devanagari script)."
        : "\n\nReply in clear, simple English unless the user explicitly writes in Hindi.";

      const messages: ChatMessage[] = [
        { role: "system", content: `${SYSTEM_PROMPT}${languageRule}` },
        ...input.messages.map((message) => ({
          role: message.role,
          content: message.content,
        })),
      ];

      const answer = await provider.complete(messages);
      return {
        answer,
        mode: "ai",
        provider: provider.name,
        disclaimer,
        emergencyNotice: false,
        language: input.language,
      };
    },
  };
}
