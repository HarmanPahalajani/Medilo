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
  const [status, setStatus] = useState<AssistantStatus | null>(null);
  const [statusLoading, setStatusLoading] = useState(true);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [statusNonce, setStatusNonce] = useState(0);

  const [runtimeUnavailable, setRuntimeUnavailable] = useState<string | null>(null);
  const [language, setLanguage] = useState<Language>("en");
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
      setChatError("This chat has reached the 12-message limit. Start a new chat to continue.");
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
    return <LoadingState label="Checking whether the AI assistant is available…" />;
  }

  if (statusError) {
    return (
      <Callout tone="error" title="Could not check the assistant status">
        <p>{statusError}</p>
        <Button variant="outline" size="sm" className="mt-1 self-start" onClick={() => setStatusNonce((v) => v + 1)}>
          <RotateCcw aria-hidden="true" />
          Try again
        </Button>
      </Callout>
    );
  }

  if (unavailable) {
    return (
      <div className="space-y-5">
        <Callout tone="warning" title="The AI assistant is not available in this environment" role="status">
          <p>
            {runtimeUnavailable ??
              status?.message ??
              "No AI provider is configured on the server. We will not simulate an AI answer."}
          </p>
          <p>
            Nothing here is broken: the pages below work right now without any AI key, and your question is
            never answered with made-up AI text.
          </p>
        </Callout>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="surface-card flex flex-col gap-2 p-5">
            <span className="flex size-10 items-center justify-center rounded-xl bg-sage text-primary">
              <Compass className="size-5" aria-hidden="true" />
            </span>
            <h3 className="font-sans text-base font-semibold">Guided care finder</h3>
            <p className="flex-1 text-sm leading-relaxed text-ink-soft">
              A rule-based helper on this page. It suggests a specialty and practical next steps without any
              AI.
            </p>
            <Button variant="primary" size="sm" className="mt-1 self-start" onClick={onOpenGuide}>
              <Compass aria-hidden="true" />
              Open guided care finder
            </Button>
          </div>
          <div className="surface-card flex flex-col gap-2 p-5">
            <span className="flex size-10 items-center justify-center rounded-xl bg-sage text-primary">
              <Search className="size-5" aria-hidden="true" />
            </span>
            <h3 className="font-sans text-base font-semibold">Provider search</h3>
            <p className="flex-1 text-sm leading-relaxed text-ink-soft">
              Browse demo hospitals, clinics and diagnostic centres by city, specialty, service, cost or
              distance.
            </p>
            <ButtonLink href="/providers" variant="outline" size="sm" className="mt-1 self-start">
              Find care
            </ButtonLink>
          </div>
          <div className="surface-card flex flex-col gap-2 p-5">
            <span className="flex size-10 items-center justify-center rounded-xl bg-sage text-primary">
              <Calculator className="size-5" aria-hidden="true" />
            </span>
            <h3 className="font-sans text-base font-semibold">Cost estimator</h3>
            <p className="flex-1 text-sm leading-relaxed text-ink-soft">
              See itemised indicative ranges for a treatment in your city, with confidence and sources.
            </p>
            <ButtonLink href="/estimator" variant="outline" size="sm" className="mt-1 self-start">
              Estimate a cost
            </ButtonLink>
          </div>
        </div>

        <p className="text-sm text-ink-soft">
          To enable AI chat, an administrator needs to configure an OpenAI-compatible provider key on the
          API server (<code className="rounded bg-muted px-1.5 py-0.5 text-xs">AI_API_KEY</code>). Emergency
          symptoms are still answered with 108 guidance even when AI is off.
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
            AI connected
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
            aria-label="Response language"
          >
            <Languages className="ml-2 size-3.5 text-muted-foreground" aria-hidden="true" />
            {(["en", "hi"] as const).map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={language === option}
                onClick={() => setLanguage(option)}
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
            New chat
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
                      <span className="sr-only">You</span>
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
                      <span className="sr-only">Assistant</span>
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
                            Emergency guidance
                          </Badge>
                        ) : (
                          <Badge tone="teal" size="sm">
                            AI-generated · navigation help only
                          </Badge>
                        )}
                        {entry.mode === "safety" ? (
                          <a
                            href="tel:108"
                            className="text-xs font-bold text-destructive underline underline-offset-2"
                          >
                            Call 108 now
                          </a>
                        ) : null}
                      </div>
                      <p className="whitespace-pre-wrap break-words">{entry.content}</p>
                      <p className="mt-2 border-t border-border/70 pt-2 text-xs leading-relaxed text-muted-foreground">
                        {AI_DISCLAIMER}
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
                      <span className="animate-pulse-soft">Thinking…</span>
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
            <Callout tone="error" title="Your question was not answered" className="mb-3">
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
                  Try again
                </Button>
              ) : null}
            </Callout>
          ) : null}

          {limitReached ? (
            <Callout tone="info" title="Message limit reached" className="mb-3">
              <p>
                A chat can hold up to {MAX_MESSAGES} messages so each request stays focused. Start a new chat
                to ask something else.
              </p>
            </Callout>
          ) : null}

          <form onSubmit={handleSubmit} className="space-y-2">
            <label htmlFor="assistant-input" className="sr-only">
              {language === "en" ? "Your question" : "आपका सवाल"}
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
                {entries.length} / {MAX_MESSAGES} messages · Enter to send, Shift+Enter for a new line
              </p>
              <Button type="submit" loading={pending} disabled={!input.trim() || limitReached}>
                {pending ? null : <Send aria-hidden="true" />}
                {pending ? "Waiting…" : text.send}
              </Button>
            </div>
          </form>
          <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
            AI replies can be wrong or incomplete and are navigation help only — not medical advice. Chat is
            not saved by Medilo.
          </p>
        </div>
      </section>

      <EmergencyCallout compact />
    </div>
  );
}

/* --------------------------- Guided finder tab --------------------------- */

function GuidePanel() {
  const [query, setQuery] = useState("");
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<GuideResponse | null>(null);

  const runGuide = async (raw: string) => {
    const text = raw.trim();
    if (text.length < 2) {
      setFieldError("Describe what you need help with (at least 2 characters).");
      return;
    }
    setFieldError(null);
    setError(null);
    setLoading(true);
    try {
      const response = await api.post<GuideResponse>("/guide", { query: text });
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
      <Callout tone="brand" title="No AI involved — this helper is rule-based" role="note">
        <p>
          The guided finder matches words in your question to a small list of specialties and gives
          practical next steps. It works without any AI provider, does not remember your question, and
          never diagnoses or prescribes.
        </p>
      </Callout>

      <form onSubmit={handleSubmit} className="surface-card space-y-4 p-5 sm:p-6" aria-label="Guided care finder" noValidate>
        <Field
          label="What do you need help with?"
          required
          error={fieldError ?? undefined}
          hint="English or Hindi, up to 300 characters. For example: knee pain, child has fever, eye check-up, बुखार और खांसी."
        >
          {(control) => (
            <Textarea
              {...control}
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                if (fieldError) setFieldError(null);
              }}
              placeholder="e.g. My father has knee pain and difficulty walking"
              maxLength={300}
              rows={2}
            />
          )}
        </Field>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Examples:</span>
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
            For emergencies, call{" "}
            <a href="tel:108" className="font-semibold text-destructive underline underline-offset-2">
              108
            </a>{" "}
            instead of using this form.
          </p>
          <Button type="submit" loading={loading} disabled={!query.trim()}>
            {loading ? null : <Stethoscope aria-hidden="true" />}
            Get guidance
          </Button>
        </div>
      </form>

      {error ? (
        <Callout tone="error" title="Could not get guidance">
          <p>{error}</p>
          <Button variant="outline" size="sm" className="mt-1 self-start" onClick={() => void runGuide(query)}>
            <RotateCcw aria-hidden="true" />
            Try again
          </Button>
        </Callout>
      ) : null}

      {loading ? <LoadingState label="Matching your concern to a specialty…" /> : null}

      {!loading && result ? (
        <div className="space-y-5" aria-live="polite">
          {result.emergencyNotice ? <EmergencyCallout /> : null}

          <section className="surface-card space-y-4 p-5 sm:p-6" aria-labelledby="guide-match-heading">
            <div className="flex flex-wrap items-center gap-2">
              <h2 id="guide-match-heading" className="text-xl font-semibold">
                Who might help
              </h2>
              <Badge tone="neutral" size="sm">
                Rule-based result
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
                      {match.name}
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
                    Find {match.name} care
                  </ButtonLink>
                </li>
              ))}
            </ul>
          </section>

          <div className="grid gap-5 lg:grid-cols-2">
            <section className="surface-card space-y-3 p-5 sm:p-6" aria-labelledby="guide-steps-heading">
              <h2 id="guide-steps-heading" className="flex items-center gap-2 font-sans text-base font-semibold">
                <LifeBuoy className="size-4 text-primary" aria-hidden="true" />
                Practical next steps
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
                  Keep going
                </h2>
                <p className="text-sm leading-relaxed text-ink-soft">
                  Compare indicative costs, then shortlist providers and write down your questions.
                </p>
                <div className="flex flex-wrap gap-2">
                  <ButtonLink href="/estimator" size="sm">
                    <Calculator aria-hidden="true" />
                    Estimate a cost
                  </ButtonLink>
                  <ButtonLink href="/providers" variant="outline" size="sm">
                    <Search aria-hidden="true" />
                    Browse providers
                  </ButtonLink>
                </div>
              </div>
              <Callout tone="brand" title="Guidance, not diagnosis" role="note">
                <p>{result.disclaimer}</p>
              </Callout>
            </div>
          </div>
        </div>
      ) : null}

      {!loading && !result && !error ? (
        <section className="surface-card space-y-2 p-5 sm:p-6">
          <h2 className="text-lg font-semibold">What you will get</h2>
          <ul className="grid gap-2 text-sm leading-relaxed text-ink-soft sm:grid-cols-2">
            {[
              "One to three specialties that may be relevant, with a plain-language reason for each.",
              "A short list of practical next steps before you book or pay for anything.",
              "Links to matching demo providers and the cost estimator.",
              "Emergency warning and 108 guidance if your words suggest a possible emergency.",
            ].map((item) => (
              <li key={item} className="flex gap-2.5">
                <span aria-hidden="true" className="mt-2 size-1.5 shrink-0 rounded-full bg-primary" />
                {item}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <Callout tone="warning" title="Still not sure if it is urgent?" role="note">
        <p className="flex items-start gap-2">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden="true" />
          <span>
            If symptoms are sudden or severe — chest pain, breathing trouble, heavy bleeding, stroke signs,
            fits or self-harm — call{" "}
            <a href="tel:108" className="font-semibold text-destructive underline underline-offset-2">
              108
            </a>{" "}
            or go to the nearest emergency department. Do not wait for an online answer.
          </span>
        </p>
      </Callout>
    </div>
  );
}

/* -------------------------------- Page -------------------------------- */

export function AssistantClient({ initialTab }: { initialTab: TabKey }) {
  const [tab, setTab] = useState<TabKey>(initialTab);

  const selectTab = (next: TabKey) => {
    setTab(next);
    window.history.replaceState(window.history.state, "", next === "guide" ? "/assistant?tab=guide" : "/assistant");
  };

  const tabs: Array<{ key: TabKey; label: string; icon: typeof Bot }> = [
    { key: "chat", label: "AI assistant", icon: Bot },
    { key: "guide", label: "Guided care finder", icon: Compass },
  ];

  return (
    <div className="page-shell space-y-7">
      <PageHeader
        eyebrow="Assistant & care guide"
        title="A calm place to ask what to do next"
        description="Use the AI assistant when it is configured, or the rule-based guided finder that always works. Both help you decide which kind of care to look for and what to ask — neither diagnoses or prescribes."
      />

      <EmergencyCallout compact />

      <div className="space-y-5">
        <div
          role="tablist"
          aria-label="Assistant modes"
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
                    No AI needed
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
            <strong className="font-semibold text-foreground">How the assistant stays honest:</strong> AI
            replies only appear when a provider is configured on the server; otherwise the page says the
            assistant is unavailable. Emergency phrases always return 108 guidance. Chats are not stored,
            and the server logs never include your message text.
          </p>
          <ButtonLink href="/privacy" variant="outline" size="sm" className="justify-self-start sm:justify-self-end">
            Privacy &amp; data
          </ButtonLink>
        </div>
      </div>
    </div>
  );
}
