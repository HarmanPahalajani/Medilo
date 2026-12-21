"use client";

import {
  Bookmark,
  BadgeCheck,
  Calculator,
  MapPin,
  Phone,
  RotateCcw,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { SavedProviderDto } from "@medilo/shared";
import { PROVIDER_TYPE_LABELS, type ProviderType } from "@medilo/shared";
import { AuthGate } from "@/components/require-auth";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import { EmptyState, LoadingState, PageHeader } from "@/components/ui/primitives";
import { api, errorMessage, isAbortError } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { useLanguage } from "@/lib/language-context";
import { localizeCity, localizeProviderType, localizeState } from "@/lib/localize-data";

export function SavedProvidersClient() {
  const { L } = useLanguage();
  return (
    <div className="page-shell space-y-7">
      <PageHeader
        eyebrow={L("Shortlist", "पसंदीदा सूची")}
        title={L("Saved providers", "सेव किए गए अस्पताल")}
        description={L(
          "Providers you want to come back to. Saving a provider is private to your account; removing one does not affect any care plan.",
          "वे अस्पताल जिन पर आप बाद में लौटना चाहते हैं। इन्हें सेव करना आपके खाते तक निजी है; हटाने से किसी केयर प्लान पर असर नहीं पड़ता।",
        )}
      />

      <AuthGate next="/saved-providers">
        <SavedProvidersList />
      </AuthGate>
    </div>
  );
}

function SavedProvidersList() {
  const { lang, L } = useLanguage();
  const hi = lang === "hi";
  const [items, setItems] = useState<SavedProviderDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    api
      .get<SavedProviderDto[]>("/saved-providers", undefined, controller.signal)
      .then((result) => setItems(result.data))
      .catch((cause) => {
        if (isAbortError(cause)) return;
        setError(errorMessage(cause));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [nonce]);

  const remove = useCallback(async (providerId: string) => {
    setRemovingId(providerId);
    setActionError(null);
    try {
      const result = await api.delete<SavedProviderDto[]>(`/saved-providers/${providerId}`);
      setItems(result.data);
    } catch (cause) {
      setActionError(errorMessage(cause));
    } finally {
      setRemovingId(null);
    }
  }, []);

  if (loading) {
    return <LoadingState label={L("Loading your saved providers…", "सेव किए गए अस्पताल लोड हो रहे हैं…")} />;
  }

  if (error) {
    return (
      <Callout tone="error" title={L("Could not load your saved providers", "सेव किए गए अस्पताल लोड नहीं हो सके")}>
        <p>{error}</p>
        <Button variant="outline" size="sm" className="mt-1 self-start" onClick={() => setNonce((value) => value + 1)}>
          <RotateCcw aria-hidden="true" />
          {L("Try again", "पुनः प्रयास करें")}
        </Button>
      </Callout>
    );
  }

  if (items.length === 0) {
    return (
      <EmptyState
        icon={Bookmark}
        title={L("No saved providers yet", "अभी कोई अस्पताल सेव नहीं किया गया")}
        description={L(
          "When you find a hospital, clinic, diagnostic centre or doctor you want to consider, open their details and choose “Save provider”. They will appear here.",
          "जब आपको कोई अस्पताल, क्लिनिक, जांच केंद्र या डॉक्टर पसंद आए, तो उसका विवरण खोलकर “अस्पताल सेव करें” दबाएं। वह यहाँ दिखाई देगा।",
        )}
        action={
          <ButtonLink href="/providers">
            <Bookmark aria-hidden="true" />
            {L("Find providers", "अस्पताल खोजें")}
          </ButtonLink>
        }
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p aria-live="polite" className="text-sm text-ink-soft">
          <strong className="font-semibold text-foreground">{items.length}</strong>{" "}
          {hi
            ? "सेव किए गए अस्पताल"
            : `saved provider${items.length === 1 ? "" : "s"}`}
        </p>
        <ButtonLink href="/providers" variant="outline" size="sm">
          {L("Browse more providers", "और अस्पताल देखें")}
        </ButtonLink>
      </div>

      {actionError ? (
        <Callout tone="error" title={L("Could not remove that provider", "अस्पताल हटाया नहीं जा सका")}>
          <p>{actionError}</p>
        </Callout>
      ) : null}

      <ul className="grid gap-4 md:grid-cols-2">
        {items.map((saved) => {
          const provider = saved.provider;
          const typeLabel = hi
            ? localizeProviderType(provider.type, lang)
            : PROVIDER_TYPE_LABELS[provider.type as ProviderType] ?? provider.type.replaceAll("_", " ");
          const removing = removingId === provider.id;
          return (
            <li key={provider.id}>
              <article className="surface-card flex h-full flex-col p-5 sm:p-6">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge tone="teal">{typeLabel}</Badge>
                  {provider.isDemo ? <Badge tone="amber">{L("Demo data", "डेमो डेटा")}</Badge> : null}
                  {provider.verified && !provider.isDemo ? (
                    <Badge tone="green">
                      <BadgeCheck aria-hidden="true" />
                      {L("Verified listing", "सत्यापित सूची")}
                    </Badge>
                  ) : null}
                </div>

                <h2 className="mt-3 font-sans text-lg font-semibold leading-snug text-foreground">
                  <Link
                    href={`/providers/${provider.slug}`}
                    className="rounded-sm decoration-primary/40 underline-offset-4 hover:text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                  >
                    {provider.name}
                  </Link>
                </h2>

                <div className="mt-3 space-y-1.5 text-sm text-muted-foreground">
                  <p className="flex items-start gap-2">
                    <MapPin className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                    <span>
                      {localizeCity(provider.city, lang)}, {localizeState(provider.state, lang)}
                    </span>
                  </p>
                  <p className="flex items-start gap-2">
                    <Phone className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                    <a
                      href={`tel:${provider.phone.replace(/\s+/g, "")}`}
                      className="rounded-sm font-medium text-primary underline-offset-4 hover:underline"
                    >
                      {provider.phone}
                    </a>
                  </p>
                </div>

                <p className="mt-3 text-xs text-muted-foreground">
                  {hi ? `सेव तिथि: ${formatDate(saved.savedAt)}` : `Saved on ${formatDate(saved.savedAt)}`}
                </p>

                <div className="mt-5 flex flex-1 flex-col justify-end">
                  <div className="flex flex-wrap gap-2">
                    <ButtonLink href={`/providers/${provider.slug}`} size="sm">
                      {L("View details", "विवरण देखें")}
                    </ButtonLink>
                    <ButtonLink
                      href={`/estimator?city=${encodeURIComponent(provider.city)}`}
                      variant="outline"
                      size="sm"
                    >
                      <Calculator aria-hidden="true" />
                      {hi
                        ? `${localizeCity(provider.city, lang)} में खर्च तुलना`
                        : `Compare costs in ${provider.city}`}
                    </ButtonLink>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-destructive hover:bg-destructive/5"
                      loading={removing}
                      disabled={removingId !== null && !removing}
                      onClick={() => void remove(provider.id)}
                      aria-label={`${L("Remove", "हटाएं")} ${provider.name}`}
                    >
                      {removing ? null : <Trash2 aria-hidden="true" />}
                      {L("Remove", "हटाएं")}
                    </Button>
                  </div>
                </div>
              </article>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
