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
import type { SavedProviderDto } from "@swasthya/shared";
import { PROVIDER_TYPE_LABELS, type ProviderType } from "@swasthya/shared";
import { AuthGate } from "@/components/require-auth";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import { EmptyState, LoadingState, PageHeader } from "@/components/ui/primitives";
import { api, errorMessage, isAbortError } from "@/lib/api";
import { formatDate } from "@/lib/format";

export function SavedProvidersClient() {
  return (
    <div className="page-shell space-y-7">
      <PageHeader
        eyebrow="Shortlist"
        title="Saved providers"
        description="Providers you want to come back to. Saving a provider is private to your account; removing one does not affect any care plan."
      />

      <AuthGate next="/saved-providers">
        <SavedProvidersList />
      </AuthGate>
    </div>
  );
}

function SavedProvidersList() {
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
    return <LoadingState label="Loading your saved providers…" />;
  }

  if (error) {
    return (
      <Callout tone="error" title="Could not load your saved providers">
        <p>{error}</p>
        <Button variant="outline" size="sm" className="mt-1 self-start" onClick={() => setNonce((value) => value + 1)}>
          <RotateCcw aria-hidden="true" />
          Try again
        </Button>
      </Callout>
    );
  }

  if (items.length === 0) {
    return (
      <EmptyState
        icon={Bookmark}
        title="No saved providers yet"
        description="When you find a hospital, clinic, diagnostic centre or doctor you want to consider, open their details and choose “Save provider”. They will appear here."
        action={
          <ButtonLink href="/providers">
            <Bookmark aria-hidden="true" />
            Find providers
          </ButtonLink>
        }
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p aria-live="polite" className="text-sm text-ink-soft">
          <strong className="font-semibold text-foreground">{items.length}</strong> saved provider
          {items.length === 1 ? "" : "s"}
        </p>
        <ButtonLink href="/providers" variant="outline" size="sm">
          Browse more providers
        </ButtonLink>
      </div>

      {actionError ? (
        <Callout tone="error" title="Could not remove that provider">
          <p>{actionError}</p>
        </Callout>
      ) : null}

      <ul className="grid gap-4 md:grid-cols-2">
        {items.map((saved) => {
          const provider = saved.provider;
          const typeLabel =
            PROVIDER_TYPE_LABELS[provider.type as ProviderType] ?? provider.type.replaceAll("_", " ");
          const removing = removingId === provider.id;
          return (
            <li key={provider.id}>
              <article className="surface-card flex h-full flex-col p-5 sm:p-6">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge tone="teal">{typeLabel}</Badge>
                  {provider.isDemo ? <Badge tone="amber">Demo data</Badge> : null}
                  {provider.verified && !provider.isDemo ? (
                    <Badge tone="green">
                      <BadgeCheck aria-hidden="true" />
                      Verified listing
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
                      {provider.city}, {provider.state}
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

                <p className="mt-3 text-xs text-muted-foreground">Saved on {formatDate(saved.savedAt)}</p>

                <div className="mt-5 flex flex-1 flex-col justify-end">
                  <div className="flex flex-wrap gap-2">
                    <ButtonLink href={`/providers/${provider.slug}`} size="sm">
                      View details
                    </ButtonLink>
                    <ButtonLink
                      href={`/estimator?city=${encodeURIComponent(provider.city)}`}
                      variant="outline"
                      size="sm"
                    >
                      <Calculator aria-hidden="true" />
                      Compare costs in {provider.city}
                    </ButtonLink>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-destructive hover:bg-destructive/5"
                      loading={removing}
                      disabled={removingId !== null && !removing}
                      onClick={() => void remove(provider.id)}
                      aria-label={`Remove ${provider.name} from saved providers`}
                    >
                      {removing ? null : <Trash2 aria-hidden="true" />}
                      Remove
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
