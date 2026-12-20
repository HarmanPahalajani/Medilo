"use client";

import {
  ArrowLeft,
  BadgeCheck,
  Bookmark,
  BookmarkCheck,
  Calculator,
  Clock,
  ExternalLink,
  Globe,
  MapPin,
  Navigation,
  Phone,
  SearchX,
  Stethoscope,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { ProviderDetail, SavedProviderDto } from "@medilo/shared";
import { ROOM_CATEGORY_LABELS, SERVICE_CATEGORY_LABELS } from "@medilo/shared";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Callout, MedicalDisclaimer } from "@/components/ui/callout";
import { EmptyState, LoadingState, SectionHeading } from "@/components/ui/primitives";
import { api, ApiError, errorMessage, fieldErrorMap, isAbortError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { formatDate, formatDateTime, formatInrRange, freshnessLabel } from "@/lib/format";
import { LeafletMap } from "@/components/leaflet-map";
import { directionsUrl } from "@/lib/map";

export function ProviderDetailClient({ slug }: { slug: string }) {
  const { user, loading: authLoading } = useAuth();
  const [provider, setProvider] = useState<ProviderDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<{ message: string; notFound: boolean } | null>(null);
  const [nonce, setNonce] = useState(0);

  const [saved, setSaved] = useState(false);
  const [savedLoading, setSavedLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveNote, setSaveNote] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    setProvider(null);
    api
      .get<ProviderDetail>(`/providers/${encodeURIComponent(slug)}`, undefined, controller.signal)
      .then((result) => setProvider(result.data))
      .catch((cause) => {
        if (isAbortError(cause)) return;
        setError({
          message: errorMessage(cause),
          notFound: cause instanceof ApiError && cause.status === 404,
        });
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [slug, nonce]);

  // Look up whether this provider is already saved for the signed-in user.
  useEffect(() => {
    setSaveError(null);
    setSaveNote(null);
    if (authLoading) return;
    if (!user || !provider) {
      setSaved(false);
      setSavedLoading(false);
      return;
    }
    let active = true;
    setSavedLoading(true);
    api
      .get<SavedProviderDto[]>("/saved-providers")
      .then((result) => {
        if (active) setSaved(result.data.some((item) => item.providerId === provider.id));
      })
      .catch(() => {
        if (active) setSaved(false);
      })
      .finally(() => {
        if (active) setSavedLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user, authLoading, provider]);

  const toggleSaved = useCallback(async () => {
    if (!provider || !user) return;
    setSaving(true);
    setSaveError(null);
    setSaveNote(null);
    try {
      const result = saved
        ? await api.delete<SavedProviderDto[]>(`/saved-providers/${provider.id}`)
        : await api.post<SavedProviderDto[]>("/saved-providers", { providerId: provider.id });
      const nowSaved = result.data.some((item) => item.providerId === provider.id);
      setSaved(nowSaved);
      setSaveNote(nowSaved ? "Saved to your providers." : "Removed from your saved providers.");
    } catch (cause) {
      const fieldErrors = fieldErrorMap(cause);
      setSaveError(Object.values(fieldErrors)[0]?.[0] ?? errorMessage(cause));
    } finally {
      setSaving(false);
    }
  }, [provider, user, saved]);

  if (loading) {
    return (
      <div className="page-shell">
        <LoadingState label="Loading provider details…" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="page-shell space-y-6">
        <Link
          href="/providers"
          className="inline-flex items-center gap-1.5 rounded-sm text-sm font-medium text-primary underline-offset-4 hover:underline"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Back to provider search
        </Link>
        {error.notFound ? (
          <EmptyState
            icon={SearchX}
            title="Provider not found"
            description="This listing may have been removed, renamed or deactivated by an administrator."
            action={<ButtonLink href="/providers">Browse other providers</ButtonLink>}
          />
        ) : (
          <Callout tone="error" title="Could not load this provider">
            <p>{error.message}</p>
            <Button variant="outline" size="sm" className="mt-1 self-start" onClick={() => setNonce((value) => value + 1)}>
              Try again
            </Button>
          </Callout>
        )}
      </div>
    );
  }

  if (!provider) return null;

  const mapLink = directionsUrl(provider.latitude, provider.longitude);
  const loginHref = `/login?next=${encodeURIComponent(`/providers/${provider.slug}`)}`;

  return (
    <div className="page-shell space-y-6">
      <Link
        href="/providers"
        className="inline-flex items-center gap-1.5 rounded-sm text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Back to provider search
      </Link>

      {/* Header card */}
      <section className="surface-card p-6 sm:p-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="max-w-3xl space-y-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge tone="teal">
                {provider.type === "diagnostic_center"
                  ? "Diagnostic centre"
                  : provider.type === "doctor"
                    ? "Doctor"
                    : provider.type === "clinic"
                      ? "Clinic"
                      : "Hospital"}
              </Badge>
              {provider.dataSource.name === "OpenStreetMap" ? (
                <Badge tone="outline">OpenStreetMap listing</Badge>
              ) : null}
              {!provider.isDemo && provider.verified ? (
                <Badge tone="green">
                  <BadgeCheck aria-hidden="true" />
                  Verified listing
                </Badge>
              ) : !provider.isDemo ? (
                <Badge tone="outline">Not verified by Medilo</Badge>
              ) : null}
            </div>
            <h1 className="text-3xl font-semibold sm:text-4xl">{provider.name}</h1>
            <p className="text-pretty text-base leading-relaxed text-ink-soft">{provider.description}</p>
            {provider.specialties.length > 0 ? (
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span className="mr-1 inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  <Stethoscope className="size-3.5" aria-hidden="true" />
                  Specialties
                </span>
                {provider.specialties.map((specialty) => (
                  <Badge key={specialty.id} tone="outline">
                    {specialty.name}
                  </Badge>
                ))}
              </div>
            ) : null}
          </div>

          <div className="flex shrink-0 flex-col items-stretch gap-2 lg:w-56">
            {authLoading || savedLoading ? (
              <div className="h-11 animate-pulse rounded-xl bg-muted" aria-hidden="true" />
            ) : user ? (
              <Button
                variant={saved ? "secondary" : "primary"}
                onClick={toggleSaved}
                loading={saving}
                aria-pressed={saved}
              >
                {saving ? null : saved ? (
                  <BookmarkCheck aria-hidden="true" />
                ) : (
                  <Bookmark aria-hidden="true" />
                )}
                {saved ? "Saved to my providers" : "Save provider"}
              </Button>
            ) : (
              <ButtonLink href={loginHref} variant="outline">
                <Bookmark aria-hidden="true" />
                Sign in to save
              </ButtonLink>
            )}
            <ButtonLink
              href={`/estimator?city=${encodeURIComponent(provider.city)}`}
              variant="ghost"
              size="sm"
              className="justify-center"
            >
              <Calculator aria-hidden="true" />
              Compare costs in {provider.city}
            </ButtonLink>
            <p aria-live="polite" className="min-h-5 text-center text-xs text-muted-foreground">
              {saveNote ? <span className="font-medium text-success">{saveNote}</span> : null}
            </p>
            {saveError ? (
              <p role="alert" className="text-center text-xs font-medium text-destructive">
                {saveError}
              </p>
            ) : null}
          </div>
        </div>

        <dl className="mt-6 grid gap-4 border-t border-border pt-5 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex gap-2.5">
            <MapPin className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Address</dt>
              <dd className="mt-0.5 text-foreground">
                {[
                  provider.addressLine,
                  provider.city,
                  provider.state,
                  provider.pincode,
                ]
                  .filter(Boolean)
                  .join(", ") || "Address not published by the source"}
              </dd>
            </div>
          </div>
          <div className="flex gap-2.5">
            <Phone className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Phone</dt>
              <dd className="mt-0.5">
                {provider.phone ? (
                  <a
                    href={`tel:${provider.phone.replace(/\s+/g, "")}`}
                    className="rounded-sm font-medium text-primary underline-offset-4 hover:underline"
                  >
                    {provider.phone}
                  </a>
                ) : (
                  <span className="text-muted-foreground">Not listed</span>
                )}
              </dd>
            </div>
          </div>
          <div className="flex gap-2.5">
            <Globe className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
            <div className="min-w-0">
              <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Website</dt>
              <dd className="mt-0.5">
                {provider.website ? (
                  <a
                    href={provider.website}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    className="inline-flex items-center gap-1 break-all rounded-sm font-medium text-primary underline-offset-4 hover:underline"
                  >
                    {provider.website.replace(/^https?:\/\//, "")}
                    <ExternalLink className="size-3.5 shrink-0" aria-hidden="true" />
                  </a>
                ) : (
                  <span className="text-muted-foreground">Not listed</span>
                )}
              </dd>
            </div>
          </div>
          <div className="flex gap-2.5">
            <Clock className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Opening hours
              </dt>
              <dd className="mt-0.5 text-foreground">
                {provider.openingHours || "Not listed by the source"}
              </dd>
            </div>
          </div>
          <div className="flex gap-2.5">
            <Clock className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Price freshness</dt>
              <dd className="mt-0.5 text-foreground">
                {provider.lastUpdatedAt ? (
                  <>
                    {freshnessLabel(provider.lastUpdatedAt)}
                    <span className="block text-xs text-muted-foreground">
                      Latest of {provider.pricingCount} active price record{provider.pricingCount === 1 ? "" : "s"}
                    </span>
                  </>
                ) : (
                  "No verified price data is available"
                )}
              </dd>
            </div>
          </div>
        </dl>
      </section>

      <Callout tone="info" title={`Source: ${provider.dataSource.name}`}>
        <p>
          {provider.dataSource.name === "OpenStreetMap"
            ? "This community-mapped listing has not been independently verified. Confirm the facility, contact details, services, hours, and prices directly before making a decision."
            : "This directory entry is maintained by Medilo. Confirm current details and prices directly with the facility."}{" "}
          {provider.dataSource.url ? (
            <a
              href={provider.dataSource.url}
              target="_blank"
              rel="noreferrer"
              className="font-semibold underline underline-offset-2"
            >
              View source record
            </a>
          ) : null}
          {provider.dataSource.updatedAt
            ? ` Source record last edited ${formatDateTime(provider.dataSource.updatedAt)}.`
            : provider.dataSource.syncedAt
              ? ` Last synced ${formatDateTime(provider.dataSource.syncedAt)}.`
              : ""}
        </p>
      </Callout>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
        {/* Services & pricing */}
        <section aria-label="Services and indicative prices" className="space-y-4">
          <SectionHeading
            title="Services and indicative prices"
            description="Only currently active price records are shown. Every range lists its source, effective dates, freshness and confidence."
            className="max-w-none"
          />

          {provider.services.length === 0 ? (
            <EmptyState
              icon={Stethoscope}
              title="No source-backed services listed"
              description="The live listing does not publish services or verified prices. Contact the facility to confirm what it offers."
            />
          ) : (
            <div className="space-y-4">
              {provider.services.map((entry) => (
                <article key={entry.service.id} className="surface-card overflow-hidden">
                  <div className="flex flex-col gap-3 border-b border-border bg-muted/40 p-5 sm:flex-row sm:items-start sm:justify-between">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-sans text-lg font-semibold text-foreground">{entry.service.name}</h3>
                        <Badge tone="neutral" size="sm">
                          {SERVICE_CATEGORY_LABELS[entry.service.category] ?? entry.service.category}
                        </Badge>
                        {entry.service.isDemo ? (
                          <Badge tone="amber" size="sm">
                            Demo data
                          </Badge>
                        ) : null}
                      </div>
                      <p className="max-w-2xl text-sm leading-relaxed text-ink-soft">{entry.service.description}</p>
                    </div>
                    <ButtonLink
                      href={`/estimator?serviceId=${entry.service.id}&city=${encodeURIComponent(provider.city)}&providerType=${provider.type}&providerIds=${provider.id}`}
                      variant="outline"
                      size="sm"
                      className="shrink-0 self-start"
                    >
                      <Calculator aria-hidden="true" />
                      Estimate this treatment
                    </ButtonLink>
                  </div>

                  {entry.pricing.length === 0 ? (
                    <div className="p-5 text-sm text-muted-foreground">
                      No active price data for this service yet. Ask the provider for a written estimate.
                    </div>
                  ) : (
                    <ul className="divide-y divide-border">
                      {entry.pricing.map((record) => (
                        <li key={record.id} className="grid gap-3 p-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start">
                          <div className="space-y-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="tabular text-lg font-semibold text-foreground">
                                {formatInrRange(record.minPrice, record.maxPrice)}
                              </p>
                              <Badge
                                tone={
                                  record.confidence === "high"
                                    ? "green"
                                    : record.confidence === "medium"
                                      ? "amber"
                                      : "red"
                                }
                                size="sm"
                              >
                                {record.confidence} confidence
                              </Badge>
                              {record.roomCategory ? (
                                <Badge tone="neutral" size="sm">
                                  {ROOM_CATEGORY_LABELS[record.roomCategory]}
                                </Badge>
                              ) : (
                                <Badge tone="neutral" size="sm">
                                  Standard / day-care
                                </Badge>
                              )}
                            </div>
                            <dl className="grid gap-x-6 gap-y-1 text-xs text-muted-foreground sm:grid-cols-2">
                              <div className="flex gap-1.5">
                                <dt className="font-semibold text-ink-soft">Source:</dt>
                                <dd>
                                  {record.source.name}
                                  {record.source.isDemo ? " (demo source)" : ""}
                                </dd>
                              </div>
                              <div className="flex gap-1.5">
                                <dt className="font-semibold text-ink-soft">Effective:</dt>
                                <dd>
                                  {formatDate(record.effectiveFrom)} –{" "}
                                  {record.effectiveTo ? formatDate(record.effectiveTo) : "open-ended"}
                                </dd>
                              </div>
                              <div className="flex gap-1.5">
                                <dt className="font-semibold text-ink-soft">Last updated:</dt>
                                <dd>
                                  {formatDate(record.lastUpdatedAt)} ({freshnessLabel(record.lastUpdatedAt)})
                                </dd>
                              </div>
                              <div className="flex gap-1.5">
                                <dt className="font-semibold text-ink-soft">
                                  {record.source.isDemo ? "Demo source date:" : "Source verified:"}
                                </dt>
                                <dd>{formatDate(record.source.lastVerifiedAt)}</dd>
                              </div>
                            </dl>
                            {record.notes ? (
                              <p className="rounded-lg bg-muted px-3 py-2 text-xs leading-relaxed text-ink-soft">
                                <span className="font-semibold">Note:</span> {record.notes}
                              </p>
                            ) : null}
                          </div>
                          <Badge tone="outline" size="sm" className="justify-self-start sm:justify-self-end">
                            {record.isDemo ? "Synthetic record" : "Record"}
                          </Badge>
                        </li>
                      ))}
                    </ul>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>

        {/* Aside: map + questions */}
        <aside className="space-y-5 lg:sticky lg:top-24">
          <section className="surface-card overflow-hidden" aria-labelledby="location-heading">
            <div className="space-y-1 p-5 pb-3">
              <h2 id="location-heading" className="font-sans text-base font-semibold">
                Location
              </h2>
              <p className="text-sm text-ink-soft">
                {provider.addressLine}, {provider.city}, {provider.state} — {provider.pincode}
              </p>
            </div>
            <div className="px-5">
              <LeafletMap
                markers={[
                  {
                    id: provider.id,
                    slug: provider.slug,
                    name: provider.name,
                    subtitle: provider.city,
                    address: provider.addressLine || undefined,
                    latitude: provider.latitude,
                    longitude: provider.longitude,
                  },
                ]}
                heightClassName="h-56"
                singleZoom={15}
              />
              <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
                Interactive map via OpenStreetMap (no API key required). Data &copy;{" "}
                <a
                  href="https://www.openstreetmap.org/copyright"
                  target="_blank"
                  rel="noreferrer"
                  className="underline underline-offset-2"
                >
                  OpenStreetMap contributors
                </a>
                . The pin is illustrative — confirm the exact address with the provider.
              </p>
            </div>
            <div className="p-5 pt-3">
              <a
                href={mapLink}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-border bg-card px-4 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              >
                <Navigation className="size-4 text-primary" aria-hidden="true" />
                Open directions
                <ExternalLink className="size-3.5 text-muted-foreground" aria-hidden="true" />
              </a>
            </div>
          </section>

          <section className="surface-card space-y-3 p-5" aria-labelledby="questions-heading">
            <h2 id="questions-heading" className="font-sans text-base font-semibold">
              Questions worth asking
            </h2>
            <ul className="space-y-2.5 text-sm leading-relaxed text-ink-soft">
              {[
                "Is the quoted package inclusive of consultation, diagnostics, medicines and follow-up?",
                "What is explicitly not included, and what could add to the bill?",
                "How many days should we plan for, including admission and recovery?",
                "Who will be the treating doctor, and what are their qualifications?",
              ].map((question) => (
                <li key={question} className="flex gap-2">
                  <span aria-hidden="true" className="mt-2 size-1.5 shrink-0 rounded-full bg-primary" />
                  {question}
                </li>
              ))}
            </ul>
            <Link
              href="/assistant"
              className="inline-flex rounded-sm text-sm font-semibold text-primary underline-offset-4 hover:underline"
            >
              More help preparing for a visit →
            </Link>
          </section>
        </aside>
      </div>

      <MedicalDisclaimer />
    </div>
  );
}
