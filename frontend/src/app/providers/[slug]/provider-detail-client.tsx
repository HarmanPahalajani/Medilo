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
import { useLanguage } from "@/lib/language-context";
import {
  localizeCity,
  localizeConfidence,
  localizeFreshness,
  localizeProviderType,
  localizeRoomCategory,
  localizeServiceCategory,
  localizeServiceDesc,
  localizeServiceName,
  localizeSpecialtyName,
  localizeState,
} from "@/lib/localize-data";
import { formatDate, formatDateTime, formatInrRange, freshnessLabel } from "@/lib/format";
import { LeafletMap } from "@/components/leaflet-map";
import { directionsUrl } from "@/lib/map";

export function ProviderDetailClient({ slug }: { slug: string }) {
  const { user, loading: authLoading } = useAuth();
  const { lang, L } = useLanguage();
  const hi = lang === "hi";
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
      setSaveNote(
        nowSaved
          ? L("Saved to your providers.", "आपके पसंदीदा अस्पतालों में सेव किया गया।")
          : L("Removed from your saved providers.", "सेव किए गए अस्पतालों से हटाया गया।"),
      );
    } catch (cause) {
      const fieldErrors = fieldErrorMap(cause);
      setSaveError(Object.values(fieldErrors)[0]?.[0] ?? errorMessage(cause));
    } finally {
      setSaving(false);
    }
  }, [provider, user, saved, L]);

  if (loading) {
    return (
      <div className="page-shell">
        <LoadingState label={L("Loading provider details…", "अस्पताल/प्रदाता का विवरण लोड हो रहा है…")} />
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
          {L("Back to provider search", "अस्पताल खोज पर वापस जाएं")}
        </Link>
        {error.notFound ? (
          <EmptyState
            icon={SearchX}
            title={L("Provider not found", "अस्पताल/प्रदाता नहीं मिला")}
            description={L(
              "This listing may have been removed, renamed or deactivated by an administrator.",
              "यह सूची हटाई गई हो सकती है, इसका नाम बदला गया हो सकता है या व्यवस्थापक द्वारा बंद की गई हो सकती है।",
            )}
            action={<ButtonLink href="/providers">{L("Browse other providers", "अन्य अस्पताल देखें")}</ButtonLink>}
          />
        ) : (
          <Callout tone="error" title={L("Could not load this provider", "यह विवरण लोड नहीं हो सका")}>
            <p>{error.message}</p>
            <Button variant="outline" size="sm" className="mt-1 self-start" onClick={() => setNonce((value) => value + 1)}>
              {L("Try again", "पुनः प्रयास करें")}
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
        {L("Back to provider search", "अस्पताल खोज पर वापस जाएं")}
      </Link>

      {/* Header card */}
      <section className="surface-card p-6 sm:p-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="max-w-3xl space-y-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge tone="teal">
                {localizeProviderType(provider.type, lang)}
              </Badge>
              {provider.dataSource.name === "OpenStreetMap" ? (
                <Badge tone="outline">{L("OpenStreetMap listing", "OpenStreetMap सूची")}</Badge>
              ) : null}
              {!provider.isDemo && provider.verified ? (
                <Badge tone="green">
                  <BadgeCheck aria-hidden="true" />
                  {L("Verified listing", "सत्यापित सूची")}
                </Badge>
              ) : !provider.isDemo ? (
                <Badge tone="outline">{L("Not verified by Medilo", "Medilo द्वारा असत्यापित")}</Badge>
              ) : null}
            </div>
            <h1 className="text-3xl font-semibold sm:text-4xl">{provider.name}</h1>
            <p className="text-pretty text-base leading-relaxed text-ink-soft">{provider.description}</p>
            {provider.specialties.length > 0 ? (
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span className="mr-1 inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  <Stethoscope className="size-3.5" aria-hidden="true" />
                  {L("Specialties", "विशेषज्ञताएं")}
                </span>
                {provider.specialties.map((specialty) => (
                  <Badge key={specialty.id} tone="outline">
                    {localizeSpecialtyName(specialty.name, lang)}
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
                {saved
                  ? L("Saved to my providers", "मेरे पसंदीदा में सेव है")
                  : L("Save provider", "अस्पताल सेव करें")}
              </Button>
            ) : (
              <ButtonLink href={loginHref} variant="outline">
                <Bookmark aria-hidden="true" />
                {L("Sign in to save", "सेव करने के लिए लॉग इन करें")}
              </ButtonLink>
            )}
            <ButtonLink
              href={`/estimator?city=${encodeURIComponent(provider.city)}`}
              variant="ghost"
              size="sm"
              className="justify-center"
            >
              <Calculator aria-hidden="true" />
              {hi
                ? `${localizeCity(provider.city, lang)} में खर्च तुलना करें`
                : `Compare costs in ${provider.city}`}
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
              <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{L("Address", "पता")}</dt>
              <dd className="mt-0.5 text-foreground">
                {[
                  provider.addressLine,
                  localizeCity(provider.city, lang),
                  localizeState(provider.state, lang),
                  provider.pincode,
                ]
                  .filter(Boolean)
                  .join(", ") || L("Address not published by the source", "स्रोत द्वारा पता प्रकाशित नहीं किया गया")}
              </dd>
            </div>
          </div>
          <div className="flex gap-2.5">
            <Phone className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{L("Phone", "फ़ोन")}</dt>
              <dd className="mt-0.5">
                {provider.phone ? (
                  <a
                    href={`tel:${provider.phone.replace(/\s+/g, "")}`}
                    className="rounded-sm font-medium text-primary underline-offset-4 hover:underline"
                  >
                    {provider.phone}
                  </a>
                ) : (
                  <span className="text-muted-foreground">{L("Not listed", "दर्ज नहीं")}</span>
                )}
              </dd>
            </div>
          </div>
          <div className="flex gap-2.5">
            <Globe className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
            <div className="min-w-0">
              <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{L("Website", "वेबसाइट")}</dt>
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
                  <span className="text-muted-foreground">{L("Not listed", "दर्ज नहीं")}</span>
                )}
              </dd>
            </div>
          </div>
          <div className="flex gap-2.5">
            <Clock className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {L("Opening hours", "खुलने का समय")}
              </dt>
              <dd className="mt-0.5 text-foreground">
                {provider.openingHours || L("Not listed by the source", "स्रोत में समय दर्ज नहीं है")}
              </dd>
            </div>
          </div>
          <div className="flex gap-2.5">
            <Clock className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{L("Price freshness", "दर अपडेट स्थिति")}</dt>
              <dd className="mt-0.5 text-foreground">
                {provider.lastUpdatedAt ? (
                  <>
                    {localizeFreshness(freshnessLabel(provider.lastUpdatedAt), lang)}
                    <span className="block text-xs text-muted-foreground">
                      {hi
                        ? `${provider.pricingCount} सक्रिय मूल्य रिकॉर्ड में से नवीनतम`
                        : `Latest of ${provider.pricingCount} active price record${provider.pricingCount === 1 ? "" : "s"}`}
                    </span>
                  </>
                ) : (
                  L("No verified price data is available", "कोई सत्यापित मूल्य डेटा उपलब्ध नहीं है")
                )}
              </dd>
            </div>
          </div>
        </dl>
      </section>

      <Callout tone="info" title={hi ? `स्रोत: ${provider.dataSource.name}` : `Source: ${provider.dataSource.name}`}>
        <p>
          {provider.dataSource.name === "OpenStreetMap"
            ? L(
                "This community-mapped listing has not been independently verified. Confirm the facility, contact details, services, hours, and prices directly before making a decision.",
                "यह सामुदायिक मानचित्र सूची स्वतंत्र रूप से सत्यापित नहीं है। कोई भी निर्णय लेने से पहले अस्पताल, संपर्क जानकारी, सेवाओं, समय और शुल्क की सीधे पुष्टि करें।",
              )
            : L(
                "This directory entry is maintained by Medilo. Confirm current details and prices directly with the facility.",
                "यह निर्देशिका सूची Medilo द्वारा संभाली जाती है। कृपया वर्तमान विवरण और शुल्क की सीधे अस्पताल से पुष्टि करें।",
              )}{" "}
          {provider.dataSource.url ? (
            <a
              href={provider.dataSource.url}
              target="_blank"
              rel="noreferrer"
              className="font-semibold underline underline-offset-2"
            >
              {L("View source record", "स्रोत रिकॉर्ड देखें")}
            </a>
          ) : null}
          {provider.dataSource.updatedAt
            ? hi
              ? ` स्रोत रिकॉर्ड अंतिम बार ${formatDateTime(provider.dataSource.updatedAt)} को संपादित किया गया।`
              : ` Source record last edited ${formatDateTime(provider.dataSource.updatedAt)}.`
            : provider.dataSource.syncedAt
              ? hi
                ? ` अंतिम सिंक ${formatDateTime(provider.dataSource.syncedAt)}।`
                : ` Last synced ${formatDateTime(provider.dataSource.syncedAt)}.`
              : ""}
        </p>
      </Callout>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
        {/* Services & pricing */}
        <section aria-label={L("Services and indicative prices", "सेवाएं और अनुमानित दरें")} className="space-y-4">
          <SectionHeading
            title={L("Services and indicative prices", "सेवाएं और अनुमानित दरें")}
            description={L(
              "Only currently active price records are shown. Every range lists its source, effective dates, freshness and confidence.",
              "केवल वर्तमान में सक्रिय मूल्य रिकॉर्ड दिखाए जाते हैं। हर सीमा के साथ उसका स्रोत, लागू तिथियां, अपडेट स्थिति और भरोसा स्तर दिया गया है।",
            )}
            className="max-w-none"
          />

          {provider.services.length === 0 ? (
            <EmptyState
              icon={Stethoscope}
              title={L("No source-backed services listed", "कोई स्रोत-आधारित सेवा सूचीबद्ध नहीं")}
              description={L(
                "The live listing does not publish services or verified prices. Contact the facility to confirm what it offers.",
                "इस लाइव सूची में सेवाओं या सत्यापित दरों की जानकारी उपलब्ध नहीं है। उपलब्ध सेवाओं के लिए सीधे अस्पताल से संपर्क करें।",
              )}
            />
          ) : (
            <div className="space-y-4">
              {provider.services.map((entry) => (
                <article key={entry.service.id} className="surface-card overflow-hidden">
                  <div className="flex flex-col gap-3 border-b border-border bg-muted/40 p-5 sm:flex-row sm:items-start sm:justify-between">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-sans text-lg font-semibold text-foreground">
                          {localizeServiceName(entry.service.name, entry.service.slug, lang)}
                        </h3>
                        <Badge tone="neutral" size="sm">
                          {hi
                            ? localizeServiceCategory(entry.service.category, lang)
                            : SERVICE_CATEGORY_LABELS[entry.service.category] ?? entry.service.category}
                        </Badge>
                        {entry.service.isDemo ? (
                          <Badge tone="amber" size="sm">
                            {L("Demo data", "डेमो डेटा")}
                          </Badge>
                        ) : null}
                      </div>
                      <p className="max-w-2xl text-sm leading-relaxed text-ink-soft">
                        {localizeServiceDesc(entry.service.description, entry.service.slug, lang)}
                      </p>
                    </div>
                    <ButtonLink
                      href={`/estimator?serviceId=${entry.service.id}&city=${encodeURIComponent(provider.city)}&providerType=${provider.type}&providerIds=${provider.id}`}
                      variant="outline"
                      size="sm"
                      className="shrink-0 self-start"
                    >
                      <Calculator aria-hidden="true" />
                      {L("Estimate this treatment", "इस इलाज का खर्च अनुमान")}
                    </ButtonLink>
                  </div>

                  {entry.pricing.length === 0 ? (
                    <div className="p-5 text-sm text-muted-foreground">
                      {L(
                        "No active price data for this service yet. Ask the provider for a written estimate.",
                        "इस सेवा के लिए अभी कोई सक्रिय मूल्य डेटा उपलब्ध नहीं है। अस्पताल से लिखित अनुमान मांगें।",
                      )}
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
                                {localizeConfidence(record.confidence, lang)}
                              </Badge>
                              {record.roomCategory ? (
                                <Badge tone="neutral" size="sm">
                                  {hi
                                    ? localizeRoomCategory(record.roomCategory, lang)
                                    : ROOM_CATEGORY_LABELS[record.roomCategory]}
                                </Badge>
                              ) : (
                                <Badge tone="neutral" size="sm">
                                  {L("Standard / day-care", "मानक / डे-केयर")}
                                </Badge>
                              )}
                            </div>
                            <dl className="grid gap-x-6 gap-y-1 text-xs text-muted-foreground sm:grid-cols-2">
                              <div className="flex gap-1.5">
                                <dt className="font-semibold text-ink-soft">{L("Source:", "स्रोत:")}</dt>
                                <dd>
                                  {record.source.name}
                                  {record.source.isDemo ? L(" (demo source)", " (डेमो स्रोत)") : ""}
                                </dd>
                              </div>
                              <div className="flex gap-1.5">
                                <dt className="font-semibold text-ink-soft">{L("Effective:", "लागू अवधि:")}</dt>
                                <dd>
                                  {formatDate(record.effectiveFrom)} –{" "}
                                  {record.effectiveTo ? formatDate(record.effectiveTo) : L("open-ended", "चालू")}
                                </dd>
                              </div>
                              <div className="flex gap-1.5">
                                <dt className="font-semibold text-ink-soft">{L("Last updated:", "अंतिम अपडेट:")}</dt>
                                <dd>
                                  {formatDate(record.lastUpdatedAt)} ({localizeFreshness(freshnessLabel(record.lastUpdatedAt), lang)})
                                </dd>
                              </div>
                              <div className="flex gap-1.5">
                                <dt className="font-semibold text-ink-soft">
                                  {record.source.isDemo
                                    ? L("Demo source date:", "डेमो स्रोत तिथि:")
                                    : L("Source verified:", "स्रोत सत्यापन:")}
                                </dt>
                                <dd>{formatDate(record.source.lastVerifiedAt)}</dd>
                              </div>
                            </dl>
                            {record.notes ? (
                              <p className="rounded-lg bg-muted px-3 py-2 text-xs leading-relaxed text-ink-soft">
                                <span className="font-semibold">{L("Note:", "नोट:")}</span> {record.notes}
                              </p>
                            ) : null}
                          </div>
                          <Badge tone="outline" size="sm" className="justify-self-start sm:justify-self-end">
                            {record.isDemo ? L("Synthetic record", "सिंथेटिक रिकॉर्ड") : L("Record", "रिकॉर्ड")}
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
                {L("Location", "स्थान")}
              </h2>
              <p className="text-sm text-ink-soft">
                {[provider.addressLine, localizeCity(provider.city, lang), localizeState(provider.state, lang)]
                  .filter(Boolean)
                  .join(", ")}{" "}
                {provider.pincode ? `— ${provider.pincode}` : ""}
              </p>
            </div>
            <div className="px-5">
              <LeafletMap
                markers={[
                  {
                    id: provider.id,
                    slug: provider.slug,
                    name: provider.name,
                    subtitle: localizeCity(provider.city, lang),
                    address: provider.addressLine || undefined,
                    latitude: provider.latitude,
                    longitude: provider.longitude,
                  },
                ]}
                heightClassName="h-56"
                singleZoom={15}
              />
              <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
                {hi ? (
                  <>
                    OpenStreetMap द्वारा इंटरैक्टिव मानचित्र (किसी API कुंजी की आवश्यकता नहीं)। डेटा &copy;{" "}
                    <a
                      href="https://www.openstreetmap.org/copyright"
                      target="_blank"
                      rel="noreferrer"
                      className="underline underline-offset-2"
                    >
                      OpenStreetMap योगदानकर्ता
                    </a>
                    । पिन केवल सांकेतिक है — सटीक पते की अस्पताल से पुष्टि करें।
                  </>
                ) : (
                  <>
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
                  </>
                )}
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
                {L("Open directions", "रास्ता देखें")}
                <ExternalLink className="size-3.5 text-muted-foreground" aria-hidden="true" />
              </a>
            </div>
          </section>

          <section className="surface-card space-y-3 p-5" aria-labelledby="questions-heading">
            <h2 id="questions-heading" className="font-sans text-base font-semibold">
              {L("Questions worth asking", "पूछने लायक ज़रूरी सवाल")}
            </h2>
            <ul className="space-y-2.5 text-sm leading-relaxed text-ink-soft">
              {(hi
                ? [
                    "क्या बताए गए पैकेज में परामर्श, जांच, दवाइयां और फ़ॉलो-अप शामिल हैं?",
                    "कौन-सी चीज़ें स्पष्ट रूप से शामिल नहीं हैं, जिनसे बिल बढ़ सकता है?",
                    "भर्ती और आराम सहित कुल कितने दिन की योजना बनानी चाहिए?",
                    "इलाज करने वाले डॉक्टर कौन होंगे और उनकी योग्यता क्या है?",
                  ]
                : [
                    "Is the quoted package inclusive of consultation, diagnostics, medicines and follow-up?",
                    "What is explicitly not included, and what could add to the bill?",
                    "How many days should we plan for, including admission and recovery?",
                    "Who will be the treating doctor, and what are their qualifications?",
                  ]
              ).map((question) => (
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
              {L("More help preparing for a visit →", "विज़िट की तैयारी में और मदद →")}
            </Link>
          </section>
        </aside>
      </div>

      <MedicalDisclaimer />
    </div>
  );
}
