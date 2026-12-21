"use client";

import {
  AlertTriangle,
  Bot,
  Calculator,
  Compass,
  Languages,
  LifeBuoy,
  MessageCircleHeart,
  RotateCcw,
  Search,
  Send,
  ShieldAlert,
  Sparkles,
  Stethoscope,
  User,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import type { AssistantReply, AssistantStatus, GuideResponse } from "@medilo/shared";
import { AI_DISCLAIMER } from "@medilo/shared";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Callout, EmergencyCallout, MedicalDisclaimer } from "@/components/ui/callout";
import { Field, Textarea } from "@/components/ui/field";
import { LoadingState, PageHeader } from "@/components/ui/primitives";
import { api, ApiError, errorMessage, fieldErrorMap } from "@/lib/api";
import { useLanguage } from "@/lib/language-context";
import { localizeSpecialtyName } from "@/lib/localize-data";
import { cn } from "@/lib/utils";

type TabKey = "chat" | "guide";
type Language = "en" | "hi";

interface ChatEntry {
  id: string;
  role: "user" | "assistant";
  content: string;
  mode?: "ai" | "safety";
  provider?: string | null;
}

type ChatPayload = Array<{ role: "user" | "assistant"; content: string }>;

const MAX_MESSAGES = 12;
const MAX_INPUT = 2000;

const UI_TEXT: Record<
  Language,
  { placeholder: string; send: string; suggestions: string[]; greeting: string }
> = {
  en: {
    placeholder: "Type your question… e.g. Which specialist treats knee pain?",
    send: "Send",
    greeting:
      "Ask a general question about finding the right kind of care, preparing for a visit, or what to ask a clinician. I will not diagnose or prescribe.",
    suggestions: [
      "I have had a fever and cough for three days. Which specialist should I see?",
      "What should I ask before cataract surgery?",
      "How do I prepare for a first cardiology visit?",
    ],
  },
  hi: {
    placeholder: "अपना सवाल लिखें… जैसे घुटने के दर्द के लिए किस डॉक्टर को दिखाऊं?",
    send: "भेजें",
    greeting:
      "सही डॉक्टर खोजने, अपॉइंटमेंट की तैयारी या डॉक्टर से क्या पूछें — ऐसे सामान्य सवाल पूछें। मैं निदान या दवा की सलाह नहीं दूंगा।",
    suggestions: [
      "मुझे तीन दिन से बुखार और खांसी है, किस डॉक्टर को दिखाऊं?",
      "मोतियाबिंद की सर्जरी से पहले क्या पूछूं?",
      "दिल के डॉक्टर से पहली मुलाकात की तैयारी कैसे करें?",
    ],
  },
};

const GUIDE_EXAMPLES = [
  "knee pain",
  "child has fever",
  "eye check-up",
  "बुखार और खांसी",
  "kidney dialysis",
  "पेट दर्द",
];

function makeId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

/* ------------------------------ Chat tab ------------------------------ */

function ChatPanel({ onOpenGuide }: { onOpenGuide: () => void }) {
  const { lang: globalLang, setLang: setGlobalLang, L } = useLanguage();
  const hi = globalLang === "hi";
  const [status, setStatus] = useState<AssistantStatus | null>(null);
  const [statusLoading, setStatusLoading] = useState(true);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [statusNonce, setStatusNonce] = useState(0);

  const [runtimeUnavailable, setRuntimeUnavailable] = useState<string | null>(null);
  const language: Language = globalLang;
  const [entries, setEntries] = useState<ChatEntry[]>([]);
  const [input, setInput] = useState("");
  const [pending, setPending] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [failedPayload, setFailedPayload] = useState<ChatPayload | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let active = true;
    setStatusLoading(true);
    setStatusError(null);
    api
      .get<AssistantStatus>("/assistant/status")
      .then((result) => {
        if (!active) return;
        setStatus(result.data);
        if (result.data.mode === "unavailable") {
          onOpenGuide();
        }
      })
      .catch((cause) => {
        if (active) setStatusError(errorMessage(cause));
      })
      .finally(() => {
        if (active) setStatusLoading(false);
      });
    return () => {
      active = false;
    };
  }, [statusNonce]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "nearest" });
  }, [entries.length, pending, chatError]);

  const sendPayload = useCallback(
    async (payload: ChatPayload, lang: Language) => {
      setPending(true);
      setChatError(null);
      try {
        const result = await api.post<AssistantReply>("/assistant", { messages: payload, language: lang });
        setEntries((prev) => [
          ...prev,
          {
            id: makeId(),
            role: "assistant",
            content: result.data.answer,
            mode: result.data.mode === "safety" ? "safety" : "ai",
            provider: result.data.provider,
          },
        ]);
        setFailedPayload(null);
      } catch (cause) {
        if (cause instanceof ApiError && cause.code === "ASSISTANT_UNAVAILABLE") {
          // The server says no AI provider is configured. Say so plainly and
          // drop the optimistic question so it does not look half-answered.
          setRuntimeUnavailable(cause.message);
          setEntries((prev) => (prev.length > 0 && prev[prev.length - 1]?.role === "user" ? prev.slice(0, -1) : prev));
          setFailedPayload(null);
        } else {
          setFailedPayload(payload);
          setChatError(errorMessage(cause));
        }
      } finally {
        setPending(false);
      }
    },
    [],
  );

  const limitReached = entries.length >= MAX_MESSAGES;
  const unavailable = runtimeUnavailable !== null || (status !== null && !status.available);
  const text = UI_TEXT[language];

  const handleSend = (raw?: string) => {
    const content = (raw ?? input).trim();
    if (!content || pending || unavailable) return;
    if (entries.length + 1 > MAX_MESSAGES) {
      setChatError(
        L(
          "This chat has reached the 12-message limit. Start a new chat to continue.",
          "इस चैट में 12 संदेशों की सीमा पूरी हो गई है। आगे पूछने के लिए नई चैट शुरू करें।",
        ),
      );
      return;
    }
    const payload: ChatPayload = [
      ...entries.map((entry) => ({ role: entry.role, content: entry.content })),
      { role: "user" as const, content },
    ];
    setEntries((prev) => [...prev, { id: makeId(), role: "user", content }]);
    setInput("");
    setFailedPayload(payload);
    void sendPayload(payload, language);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    handleSend();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      handleSend();
    }
  };

  const startNewChat = () => {
    setEntries([]);
    setChatError(null);
    setFailedPayload(null);
    setInput("");
  };

  if (statusLoading) {
    return (
      <LoadingState
        label={L(
          "Checking whether the AI assistant is available…",
          "जांचा जा रहा है कि एआई सहायक उपलब्ध है या नहीं…",
        )}
      />
    );
  }

  if (statusError) {
    return (
      <Callout tone="error" title={L("Could not check the assistant status", "सहायक की स्थिति नहीं जांच सके")}>
        <p>{statusError}</p>
        <Button variant="outline" size="sm" className="mt-1 self-start" onClick={() => setStatusNonce((v) => v + 1)}>
          <RotateCcw aria-hidden="true" />
          {L("Try again", "पुनः प्रयास करें")}
        </Button>
      </Callout>
    );
  }

  if (unavailable) {
    return (
      <div className="space-y-5">
        <Callout
          tone="warning"
          title={L(
            "The AI assistant is not available in this environment",
            "इस वातावरण में एआई सहायक उपलब्ध नहीं है",
          )}
          role="status"
        >
          <p>
            {runtimeUnavailable ??
              status?.message ??
              L(
                "No AI provider is configured on the server. We will not simulate an AI answer.",
                "सर्वर पर कोई एआई प्रदाता कॉन्फ़िगर नहीं है। हम नकली एआई उत्तर नहीं दिखाते।",
              )}
          </p>
          <p>
            {L(
              "Nothing here is broken: the pages below work right now without any AI key, and your question is never answered with made-up AI text.",
              "यहाँ कुछ भी खराब नहीं है: नीचे दिए गए सभी विकल्प बिना किसी एआई कुंजी के काम करते हैं, और आपके सवाल का जवाब कभी भी मनगढ़ंत टेक्स्ट से नहीं दिया जाता।",
            )}
          </p>
        </Callout>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="surface-card flex flex-col gap-2 p-5">
            <span className="flex size-10 items-center justify-center rounded-xl bg-sage text-primary">
              <Compass className="size-5" aria-hidden="true" />
            </span>
            <h3 className="font-sans text-base font-semibold">{L("Guided care finder", "गाइडेड केयर फ़ाइंडर")}</h3>
            <p className="flex-1 text-sm leading-relaxed text-ink-soft">
              {L(
                "A rule-based helper on this page. It suggests a specialty and practical next steps without any AI.",
                "इस पेज पर नियम-आधारित सहायक। यह बिना किसी एआई के उपयुक्त विशेषज्ञ और अगले कदम सुझाता है।",
              )}
            </p>
            <Button variant="primary" size="sm" className="mt-1 self-start" onClick={onOpenGuide}>
              <Compass aria-hidden="true" />
              {L("Open guided care finder", "गाइडेड केयर फ़ाइंडर खोलें")}
            </Button>
          </div>
          <div className="surface-card flex flex-col gap-2 p-5">
            <span className="flex size-10 items-center justify-center rounded-xl bg-sage text-primary">
              <Search className="size-5" aria-hidden="true" />
            </span>
            <h3 className="font-sans text-base font-semibold">{L("Provider search", "अस्पताल खोज")}</h3>
            <p className="flex-1 text-sm leading-relaxed text-ink-soft">
              {L(
                "Browse hospitals, clinics and diagnostic centres by city, specialty, service, cost or distance.",
                "शहर, विशेषज्ञता, सेवा, लागत या दूरी के आधार पर अस्पताल, क्लिनिक और जांच केंद्र खोजें।",
              )}
            </p>
            <ButtonLink href="/providers" variant="outline" size="sm" className="mt-1 self-start">
              {L("Find care", "अस्पताल खोजें")}
            </ButtonLink>
          </div>
          <div className="surface-card flex flex-col gap-2 p-5">
            <span className="flex size-10 items-center justify-center rounded-xl bg-sage text-primary">
              <Calculator className="size-5" aria-hidden="true" />
            </span>
            <h3 className="font-sans text-base font-semibold">{L("Cost estimator", "खर्च अनुमान")}</h3>
            <p className="flex-1 text-sm leading-relaxed text-ink-soft">
              {L(
                "See itemised indicative ranges for a treatment in your city, with confidence and sources.",
                "अपने शहर में किसी इलाज की आइटम-वार अनुमानित दरें, स्रोत और भरोसा स्तर के साथ देखें।",
              )}
            </p>
            <ButtonLink href="/estimator" variant="outline" size="sm" className="mt-1 self-start">
              {L("Estimate a cost", "खर्च जानें")}
            </ButtonLink>
          </div>
        </div>

        <p className="text-sm text-ink-soft">
          {hi ? (
            <>
              एआई चैट चालू करने के लिए व्यवस्थापक को API सर्वर पर{" "}
              <code className="rounded bg-muted px-1.5 py-0.5 text-xs">AI_API_KEY</code> कॉन्फ़िगर करना होगा।
              एआई बंद होने पर भी आपातकालीन लक्षणों पर 108 मार्गदर्शन तुरंत दिखाया जाता है।
            </>
          ) : (
            <>
              To enable AI chat, an administrator needs to configure an OpenAI-compatible provider key on the
              API server (<code className="rounded bg-muted px-1.5 py-0.5 text-xs">AI_API_KEY</code>). Emergency
              symptoms are still answered with 108 guidance even when AI is off.
            </>
          )}
        </p>
        <EmergencyCallout compact />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="surface-card flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="green">
            <Sparkles aria-hidden="true" />
            {L("AI connected", "एआई जुड़ा है")}
          </Badge>
          {status?.provider ? (
            <span className="text-xs text-muted-foreground">
              {status.provider}
              {status.model ? ` · ${status.model}` : ""}
            </span>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div
            className="inline-flex items-center rounded-full border border-border bg-muted p-0.5"
            role="group"
            aria-label={L("Response language", "उत्तर की भाषा")}
          >
            <Languages className="ml-2 size-3.5 text-muted-foreground" aria-hidden="true" />
            {(["en", "hi"] as const).map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={language === option}
                onClick={() => setGlobalLang(option)}
                className={cn(
                  "min-h-8 rounded-full px-3 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  language === option ? "bg-card text-primary shadow-sm" : "text-ink-soft hover:text-foreground",
                )}
              >
                {option === "en" ? "English" : "हिंदी"}
              </button>
            ))}
          </div>
          <Button variant="ghost" size="sm" onClick={startNewChat} disabled={pending || (entries.length === 0 && !chatError)}>
            <RotateCcw aria-hidden="true" />
            {L("New chat", "नई चैट")}
          </Button>
        </div>
      </div>

      {/* Conversation */}
      <section
        aria-label="Conversation with the assistant"
        className="surface-card flex flex-col overflow-hidden"
      >
        <div className="max-h-[32rem] min-h-64 space-y-4 overflow-y-auto p-4 sm:p-5" aria-live="polite">
          {entries.length === 0 ? (
            <div className="space-y-4">
              <div className="flex items-start gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-sage text-primary">
                  <MessageCircleHeart className="size-5" aria-hidden="true" />
                </span>
                <div className="rounded-2xl rounded-tl-md bg-muted px-4 py-3 text-sm leading-relaxed text-ink-soft">
                  <p className="font-medium text-foreground">{text.greeting}</p>
                  <p className="mt-1.5">
                    {language === "en"
                      ? "This chat is not saved. Please do not share ID numbers, passwords, financial details or sensitive records."
                      : "यह चैट सेव नहीं होती। कृपया पहचान पत्र, पासवर्ड, बैंक जानकारी या गोपनीय रिकॉर्ड साझा न करें।"}
                  </p>
                </div>
              </div>
              <div className="space-y-2 pl-12">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  {language === "en" ? "Try asking" : "ऐसे पूछकर देखें"}
                </p>
                <div className="flex flex-col items-start gap-2">
                  {text.suggestions.map((suggestion) => (
                    <button
                      key={suggestion}
                      type="button"
                      onClick={() => handleSend(suggestion)}
                      disabled={pending}
                      className="rounded-xl border border-border bg-card px-3.5 py-2 text-left text-sm text-foreground transition-colors hover:border-primary/30 hover:bg-sage focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <ol className="space-y-4">
              {entries.map((entry) =>
                entry.role === "user" ? (
                  <li key={entry.id} className="flex items-start justify-end gap-3">
                    <div className="max-w-[85%] rounded-2xl rounded-tr-md bg-primary px-4 py-2.5 text-sm leading-relaxed text-primary-foreground">
                      <p className="whitespace-pre-wrap break-words">{entry.content}</p>
                    </div>
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary">
                      <User className="size-4" aria-hidden="true" />
                      <span className="sr-only">{L("You", "आप")}</span>
                    </span>
                  </li>
                ) : (
                  <li key={entry.id} className="flex items-start gap-3">
                    <span
                      className={cn(
                        "flex size-9 shrink-0 items-center justify-center rounded-xl",
                        entry.mode === "safety" ? "bg-destructive/10 text-destructive" : "bg-sage text-primary",
                      )}
                    >
                      {entry.mode === "safety" ? (
                        <ShieldAlert className="size-5" aria-hidden="true" />
                      ) : (
                        <Bot className="size-5" aria-hidden="true" />
                      )}
                      <span className="sr-only">{L("Assistant", "सहायक")}</span>
                    </span>
                    <div
                      className={cn(
                        "max-w-[88%] rounded-2xl rounded-tl-md border px-4 py-3 text-sm leading-relaxed",
                        entry.mode === "safety"
                          ? "border-destructive/25 bg-destructive/5 text-foreground"
                          : "border-border bg-muted text-foreground",
                      )}
                    >
                      <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
                        {entry.mode === "safety" ? (
                          <Badge tone="red" size="sm">
                            {L("Emergency guidance", "आपातकालीन मार्गदर्शन")}
                          </Badge>
                        ) : (
                          <Badge tone="teal" size="sm">
                            {L("AI-generated · navigation help only", "एआई-जनित · केवल मार्गदर्शन")}
                          </Badge>
                        )}
                        {entry.mode === "safety" ? (
                          <a
                            href="tel:108"
                            className="text-xs font-bold text-destructive underline underline-offset-2"
                          >
                            {L("Call 108 now", "अभी 108 पर कॉल करें")}
                          </a>
                        ) : null}
                      </div>
                      <p className="whitespace-pre-wrap break-words">{entry.content}</p>
                      <p className="mt-2 border-t border-border/70 pt-2 text-xs leading-relaxed text-muted-foreground">
                        {hi
                          ? "एआई उत्तर केवल सामान्य मार्गदर्शन के लिए हैं — ये चिकित्सीय निदान, उपचार या डॉक्टर के परामर्श का विकल्प नहीं हैं।"
                          : AI_DISCLAIMER}
                      </p>
                    </div>
                  </li>
                ),
              )}
              {pending ? (
                <li className="flex items-start gap-3" role="status">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-sage text-primary">
                    <Bot className="size-5" aria-hidden="true" />
                  </span>
                  <div className="rounded-2xl rounded-tl-md border border-border bg-muted px-4 py-3 text-sm text-muted-foreground">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="animate-pulse-soft">{L("Thinking…", "सोच रहा हूँ…")}</span>
                    </span>
                  </div>
                </li>
              ) : null}
            </ol>
          )}
          <div ref={endRef} />
        </div>

        {/* Composer */}
        <div className="border-t border-border bg-muted/30 p-4 sm:p-5">
          {chatError ? (
            <Callout tone="error" title={L("Your question was not answered", "आपके सवाल का जवाब नहीं मिल सका")} className="mb-3">
              <p>{chatError}</p>
              {failedPayload ? (
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-1 self-start"
                  loading={pending}
                  onClick={() => void sendPayload(failedPayload, language)}
                >
                  <RotateCcw aria-hidden="true" />
                  {L("Try again", "पुनः प्रयास करें")}
                </Button>
              ) : null}
            </Callout>
          ) : null}

          {limitReached ? (
            <Callout tone="info" title={L("Message limit reached", "संदेश सीमा पूरी हुई")} className="mb-3">
              <p>
                {L(
                  `A chat can hold up to ${MAX_MESSAGES} messages so each request stays focused. Start a new chat to ask something else.`,
                  `एक चैट में अधिकतम ${MAX_MESSAGES} संदेश रह सकते हैं। नया सवाल पूछने के लिए नई चैट शुरू करें।`,
                )}
              </p>
            </Callout>
          ) : null}

          <form onSubmit={handleSubmit} className="space-y-2">
            <label htmlFor="assistant-input" className="sr-only">
              {L("Your question", "आपका सवाल")}
            </label>
            <Textarea
              id="assistant-input"
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={text.placeholder}
              maxLength={MAX_INPUT}
              rows={2}
              disabled={pending || limitReached}
              className="min-h-20 bg-card"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-muted-foreground">
                {hi
                  ? `${entries.length} / ${MAX_MESSAGES} संदेश · भेजने के लिए Enter, नई लाइन के लिए Shift+Enter`
                  : `${entries.length} / ${MAX_MESSAGES} messages · Enter to send, Shift+Enter for a new line`}
              </p>
              <Button type="submit" loading={pending} disabled={!input.trim() || limitReached}>
                {pending ? null : <Send aria-hidden="true" />}
                {pending ? L("Waiting…", "प्रतीक्षा करें…") : text.send}
              </Button>
            </div>
          </form>
          <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
            {L(
              "AI replies can be wrong or incomplete and are navigation help only — not medical advice. Chat is not saved by Medilo.",
              "एआई उत्तर गलत या अधूरे हो सकते हैं और केवल मार्गदर्शन के लिए हैं — ये चिकित्सीय सलाह नहीं हैं। Medilo आपकी चैट सेव नहीं करता।",
            )}
          </p>
        </div>
      </section>

      <EmergencyCallout compact />
    </div>
  );
}

/* --------------------------- Guided finder tab --------------------------- */

function GuidePanel() {
  const { lang, L } = useLanguage();
  const hi = lang === "hi";
  const [query, setQuery] = useState("");
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<GuideResponse | null>(null);

  const runGuide = async (raw: string) => {
    const text = raw.trim();
    if (text.length < 2) {
      setFieldError(
        L(
          "Describe what you need help with (at least 2 characters).",
          "अपनी समस्या लिखें (कम से कम 2 अक्षर)।",
        ),
      );
      return;
    }
    setFieldError(null);
    setError(null);
    setLoading(true);
    try {
      const response = await api.post<GuideResponse>("/guide", { query: text, language: lang });
      setResult(response.data);
    } catch (cause) {
      setResult(null);
      const fieldErrors = fieldErrorMap(cause);
      const first = Object.values(fieldErrors)[0]?.[0] ?? null;
      if (first) setFieldError(first);
      else setError(errorMessage(cause));
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void runGuide(query);
  };

  return (
    <div className="space-y-5">
      <Callout
        tone="brand"
        title={L("No AI involved — this helper is rule-based", "बिना एआई के — यह नियम-आधारित सहायक है")}
        role="note"
      >
        <p>
          {L(
            "The guided finder matches words in your question to a small list of specialties and gives practical next steps. It works without any AI provider, does not remember your question, and never diagnoses or prescribes.",
            "गाइडेड फ़ाइंडर आपके सवाल के शब्दों को चिकित्सा विशेषज्ञताओं की सूची से मिलाकर व्यावहारिक अगले कदम सुझाता है। यह बिना किसी एआई के काम करता है, आपका सवाल सेव नहीं करता और कभी भी निदान या दवा की सलाह नहीं देता।",
          )}
        </p>
      </Callout>

      <form
        onSubmit={handleSubmit}
        className="surface-card space-y-4 p-5 sm:p-6"
        aria-label={L("Guided care finder", "गाइडेड केयर फ़ाइंडर")}
        noValidate
      >
        <Field
          label={L("What do you need help with?", "आपको किस बारे में मदद चाहिए?")}
          required
          error={fieldError ?? undefined}
          hint={L(
            "English or Hindi, up to 300 characters. For example: knee pain, child has fever, eye check-up, बुखार और खांसी.",
            "हिंदी या अंग्रेज़ी में अधिकतम 300 अक्षर। उदाहरण: घुटने में दर्द, बच्चे को बुखार, आंखों की जांच।",
          )}
        >
          {(control) => (
            <Textarea
              {...control}
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                if (fieldError) setFieldError(null);
              }}
              placeholder={L(
                "e.g. My father has knee pain and difficulty walking",
                "उदा. मेरे पिताजी को घुटनों में दर्द है और चलने में दिक्कत है",
              )}
              maxLength={300}
              rows={2}
            />
          )}
        </Field>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            {L("Examples:", "उदाहरण:")}
          </span>
          {GUIDE_EXAMPLES.map((example) => (
            <button
              key={example}
              type="button"
              onClick={() => {
                setQuery(example);
                setFieldError(null);
                void runGuide(example);
              }}
              className="rounded-full border border-border bg-card px-3 py-1.5 text-xs font-medium text-ink-soft transition-colors hover:border-primary/30 hover:bg-sage hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {example}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs leading-relaxed text-muted-foreground">
            {hi ? (
              <>
                आपात स्थिति में इस फ़ॉर्म का उपयोग न करें — तुरंत{" "}
                <a href="tel:108" className="font-semibold text-destructive underline underline-offset-2">
                  108
                </a>{" "}
                पर कॉल करें।
              </>
            ) : (
              <>
                For emergencies, call{" "}
                <a href="tel:108" className="font-semibold text-destructive underline underline-offset-2">
                  108
                </a>{" "}
                instead of using this form.
              </>
            )}
          </p>
          <Button type="submit" loading={loading} disabled={!query.trim()}>
            {loading ? null : <Stethoscope aria-hidden="true" />}
            {L("Get guidance", "मार्गदर्शन पाएं")}
          </Button>
        </div>
      </form>

      {error ? (
        <Callout tone="error" title={L("Could not get guidance", "मार्गदर्शन नहीं मिल सका")}>
          <p>{error}</p>
          <Button variant="outline" size="sm" className="mt-1 self-start" onClick={() => void runGuide(query)}>
            <RotateCcw aria-hidden="true" />
            {L("Try again", "पुनः प्रयास करें")}
          </Button>
        </Callout>
      ) : null}

      {loading ? (
        <LoadingState label={L("Matching your concern to a specialty…", "आपकी समस्या से उपयुक्त विशेषज्ञ मिलाया जा रहा है…")} />
      ) : null}

      {!loading && result ? (
        <div className="space-y-5" aria-live="polite">
          {result.emergencyNotice ? <EmergencyCallout /> : null}

          <section className="surface-card space-y-4 p-5 sm:p-6" aria-labelledby="guide-match-heading">
            <div className="flex flex-wrap items-center gap-2">
              <h2 id="guide-match-heading" className="text-xl font-semibold">
                {L("Who might help", "किस विशेषज्ञ से मिलना चाहिए")}
              </h2>
              <Badge tone="neutral" size="sm">
                {L("Rule-based result", "नियम-आधारित परिणाम")}
              </Badge>
            </div>
            <ul className="grid gap-3">
              {result.matched.map((match) => (
                <li
                  key={match.slug}
                  className="flex flex-col gap-3 rounded-xl border border-border bg-muted/40 p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="space-y-1">
                    <p className="inline-flex items-center gap-2 font-sans text-base font-semibold text-foreground">
                      <Stethoscope className="size-4 text-primary" aria-hidden="true" />
                      {localizeSpecialtyName(match.name, lang)}
                    </p>
                    <p className="text-sm leading-relaxed text-ink-soft">{match.reason}</p>
                  </div>
                  <ButtonLink
                    href={`/providers?specialty=${encodeURIComponent(match.slug)}`}
                    variant="outline"
                    size="sm"
                    className="shrink-0 self-start sm:self-center"
                  >
                    <Search aria-hidden="true" />
                    {hi
                      ? `${localizeSpecialtyName(match.name, lang)} देखें`
                      : `Find ${match.name} care`}
                  </ButtonLink>
                </li>
              ))}
            </ul>
          </section>

          <div className="grid gap-5 lg:grid-cols-2">
            <section className="surface-card space-y-3 p-5 sm:p-6" aria-labelledby="guide-steps-heading">
              <h2 id="guide-steps-heading" className="flex items-center gap-2 font-sans text-base font-semibold">
                <LifeBuoy className="size-4 text-primary" aria-hidden="true" />
                {L("Practical next steps", "व्यावहारिक अगले कदम")}
              </h2>
              <ol className="space-y-2.5 text-sm leading-relaxed text-ink-soft">
                {result.steps.map((step, index) => (
                  <li key={step} className="flex gap-3">
                    <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-sage text-xs font-semibold text-primary">
                      {index + 1}
                    </span>
                    {step}
                  </li>
                ))}
              </ol>
            </section>

            <div className="space-y-4">
              <div className="surface-card space-y-3 p-5 sm:p-6">
                <h2 className="flex items-center gap-2 font-sans text-base font-semibold">
                  <Calculator className="size-4 text-primary" aria-hidden="true" />
                  {L("Keep going", "आगे बढ़ें")}
                </h2>
                <p className="text-sm leading-relaxed text-ink-soft">
                  {L(
                    "Compare indicative costs, then shortlist providers and write down your questions.",
                    "अनुमानित खर्च की तुलना करें, अस्पतालों को शॉर्टलिस्ट करें और अपने सवाल लिख लें।",
                  )}
                </p>
                <div className="flex flex-wrap gap-2">
                  <ButtonLink href="/estimator" size="sm">
                    <Calculator aria-hidden="true" />
                    {L("Estimate a cost", "खर्च जानें")}
                  </ButtonLink>
                  <ButtonLink href="/providers" variant="outline" size="sm">
                    <Search aria-hidden="true" />
                    {L("Browse providers", "अस्पताल देखें")}
                  </ButtonLink>
                </div>
              </div>
              <Callout tone="brand" title={L("Guidance, not diagnosis", "मार्गदर्शन, निदान नहीं")} role="note">
                <p>{result.disclaimer}</p>
              </Callout>
            </div>
          </div>
        </div>
      ) : null}

      {!loading && !result && !error ? (
        <section className="surface-card space-y-2 p-5 sm:p-6">
          <h2 className="text-lg font-semibold">{L("What you will get", "आपको क्या मिलेगा")}</h2>
          <ul className="grid gap-2 text-sm leading-relaxed text-ink-soft sm:grid-cols-2">
            {(hi
              ? [
                  "1 से 3 संबंधित चिकित्सा विशेषज्ञताएं, सरल कारण सहित।",
                  "बुकिंग या भुगतान से पहले व्यावहारिक अगले कदमों की छोटी सूची।",
                  "मिलते-जुलते अस्पतालों और खर्च अनुमान के सीधे लिंक।",
                  "यदि आपके शब्दों में आपातकालीन लक्षण दिखें, तो 108 चेतावनी तुरंत।",
                ]
              : [
                  "One to three specialties that may be relevant, with a plain-language reason for each.",
                  "A short list of practical next steps before you book or pay for anything.",
                  "Links to matching demo providers and the cost estimator.",
                  "Emergency warning and 108 guidance if your words suggest a possible emergency.",
                ]
            ).map((item) => (
              <li key={item} className="flex gap-2.5">
                <span aria-hidden="true" className="mt-2 size-1.5 shrink-0 rounded-full bg-primary" />
                {item}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <Callout tone="warning" title={L("Still not sure if it is urgent?", "क्या पता नहीं चल रहा कि स्थिति गंभीर है?")} role="note">
        <p className="flex items-start gap-2">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden="true" />
          <span>
            {hi ? (
              <>
                यदि लक्षण अचानक या गंभीर हैं — सीने में दर्द, सांस लेने में तकलीफ, भारी रक्तस्राव, स्ट्रोक के
                संकेत, दौरे या स्वयं को नुकसान पहुंचाना — तो तुरंत{" "}
                <a href="tel:108" className="font-semibold text-destructive underline underline-offset-2">
                  108
                </a>{" "}
                पर कॉल करें या नज़दीकी इमरजेंसी विभाग जाएं। ऑनलाइन जवाब का इंतज़ार न करें।
              </>
            ) : (
              <>
                If symptoms are sudden or severe — chest pain, breathing trouble, heavy bleeding, stroke signs,
                fits or self-harm — call{" "}
                <a href="tel:108" className="font-semibold text-destructive underline underline-offset-2">
                  108
                </a>{" "}
                or go to the nearest emergency department. Do not wait for an online answer.
              </>
            )}
          </span>
        </p>
      </Callout>
    </div>
  );
}

/* -------------------------------- Page -------------------------------- */

export function AssistantClient({ initialTab }: { initialTab: TabKey }) {
  const { L } = useLanguage();
  const [tab, setTab] = useState<TabKey>(initialTab);

  const selectTab = (next: TabKey) => {
    setTab(next);
    window.history.replaceState(window.history.state, "", next === "guide" ? "/assistant?tab=guide" : "/assistant");
  };

  const tabs: Array<{ key: TabKey; label: string; icon: typeof Bot }> = [
    { key: "chat", label: L("AI assistant", "एआई सहायक"), icon: Bot },
    { key: "guide", label: L("Guided care finder", "गाइडेड केयर फ़ाइंडर"), icon: Compass },
  ];

  return (
    <div className="page-shell space-y-7">
      <PageHeader
        eyebrow={L("Assistant & care guide", "सहायक और देखभाल गाइड")}
        title={L("A calm place to ask what to do next", "आगे क्या करें — शांति से पूछने की जगह")}
        description={L(
          "Use the AI assistant when it is configured, or the rule-based guided finder that always works. Both help you decide which kind of care to look for and what to ask — neither diagnoses or prescribes.",
          "जब एआई सहायक उपलब्ध हो तो उसका उपयोग करें, या नियम-आधारित गाइडेड फ़ाइंडर का जो हमेशा काम करता है। दोनों केवल सही देखभाल चुनने और सवाल पूछने में मदद करते हैं — कोई भी निदान या दवा की सलाह नहीं देता।",
        )}
      />

      <EmergencyCallout compact />

      <div className="space-y-5">
        <div
          role="tablist"
          aria-label={L("Assistant modes", "सहायक मोड")}
          className="inline-flex w-full flex-wrap gap-1 rounded-2xl border border-border bg-muted p-1 sm:w-auto"
        >
          {tabs.map((item) => {
            const selected = tab === item.key;
            const Icon = item.icon;
            return (
              <button
                key={item.key}
                id={`tab-${item.key}`}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-controls={`panel-${item.key}`}
                onClick={() => selectTab(item.key)}
                className={cn(
                  "inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:flex-none",
                  selected ? "bg-card text-primary shadow-sm" : "text-ink-soft hover:text-foreground",
                )}
              >
                <Icon className="size-4" aria-hidden="true" />
                {item.label}
                {item.key === "guide" ? (
                  <Badge tone="teal" size="sm" className="ml-1 hidden sm:inline-flex">
                    {L("No AI needed", "बिना एआई")}
                  </Badge>
                ) : null}
              </button>
            );
          })}
        </div>

        <div
          id={`panel-${tab}`}
          role="tabpanel"
          aria-labelledby={`tab-${tab}`}
          tabIndex={0}
          className="rounded-2xl focus:outline-none"
        >
          {tab === "chat" ? (
            <ChatPanel key="chat" onOpenGuide={() => selectTab("guide")} />
          ) : (
            <GuidePanel key="guide" />
          )}
        </div>
      </div>

      <div id="disclaimer" className="scroll-mt-24 space-y-3">
        <MedicalDisclaimer />
        <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-center">
          <p className="text-sm leading-relaxed text-ink-soft">
            <strong className="font-semibold text-foreground">
              {L("How the assistant stays honest:", "सहायक की पारदर्शिता:")}
            </strong>{" "}
            {L(
              "AI replies only appear when a provider is configured on the server; otherwise the page says the assistant is unavailable. Emergency phrases always return 108 guidance. Chats are not stored, and the server logs never include your message text.",
              "एआई उत्तर तभी दिखते हैं जब सर्वर पर प्रदाता कॉन्फ़िगर हो; अन्यथा पृष्ठ स्पष्ट रूप से अनुपलब्धता बताता है। आपातकालीन शब्दों पर हमेशा 108 मार्गदर्शन दिया जाता है। चैट सेव नहीं की जाती।",
            )}
          </p>
          <ButtonLink href="/privacy" variant="outline" size="sm" className="justify-self-start sm:justify-self-end">
            {L("Privacy & data", "गोपनीयता और डेटा")}
          </ButtonLink>
        </div>
      </div>
    </div>
  );
}
