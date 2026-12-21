"use client";

import {
  ChevronLeft,
  ChevronRight,
  LocateFixed,
  MapPin,
  RotateCcw,
  Search,
  SearchX,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import type { PaginationMeta, ProviderSummary } from "@medilo/shared";
import { PROVIDER_TYPES } from "@medilo/shared";
import { LeafletMap, type MapMarkerItem } from "@/components/leaflet-map";
import { ProviderCard } from "@/components/provider-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import { Field, Input, Select } from "@/components/ui/field";
import { EmptyState, Skeleton } from "@/components/ui/primitives";
import { api, buildQuery, errorMessage, isAbortError } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { useLanguage } from "@/lib/language-context";
import { localizeCity, localizeProviderType } from "@/lib/localize-data";

export interface ProviderFilters {
  q: string;
  city: string;
  type: string;
  sort: string;
}

const PAGE_SIZE = 9;
const EMPTY_FILTERS: ProviderFilters = {
  q: "",
  city: "",
  type: "",
  sort: "relevance",
};

const RADIUS_OPTIONS = [2, 5, 10, 25, 50, 100];

type GeoStatus = "idle" | "locating" | "ready" | "error";

export function ProvidersClient({
  initial,
  initialPage,
}: {
  initial: ProviderFilters;
  initialPage: number;
}) {
  const { lang } = useLanguage();
  const hi = lang === "hi";
  const [draft, setDraft] = useState<ProviderFilters>(initial);
  const [applied, setApplied] = useState<ProviderFilters>(initial);
  const [page, setPage] = useState(initialPage);
  const [items, setItems] = useState<ProviderSummary[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [formError, setFormError] = useState<string | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [radiusKm, setRadiusKm] = useState("10");
  const [geoStatus, setGeoStatus] = useState<GeoStatus>("idle");
  const [geoError, setGeoError] = useState<string | null>(null);

  const resultsRef = useRef<HTMLDivElement | null>(null);
  const skipUrlSync = useRef(true);

  useEffect(() => {
    const controller = new AbortController();
    if (!applied.city.trim() && !coords) {
      setItems([]);
      setMeta(null);
      setError(null);
      setLoading(false);
      return () => controller.abort();
    }

    setLoading(true);
    setError(null);

    const body = {
      q: applied.q || undefined,
      city: applied.city || undefined,
      type: applied.type || undefined,
      sort: applied.sort !== "relevance" ? applied.sort : undefined,
      radiusKm: Number(radiusKm),
      page,
      pageSize: PAGE_SIZE,
      ...(coords ? { lat: coords.lat, lng: coords.lng } : {}),
    };

    api
      .post<ProviderSummary[]>("/providers/search", body, controller.signal)
      .then((result) => {
        setItems(result.data);
        setMeta(result.meta ?? null);
      })
      .catch((cause) => {
        if (isAbortError(cause)) return;
        setError(errorMessage(cause));
        setItems([]);
        setMeta(null);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [applied, page, coords, radiusKm, reloadNonce]);

  useEffect(() => {
    if (skipUrlSync.current) {
      skipUrlSync.current = false;
      return;
    }
    const query = buildQuery({
      q: applied.q,
      city: applied.city,
      type: applied.type,
      sort: applied.sort !== "relevance" ? applied.sort : undefined,
      page: page > 1 ? page : undefined,
    });
    window.history.replaceState(window.history.state, "", `${window.location.pathname}${query}`);
  }, [applied, page]);

  const update = (key: keyof ProviderFilters, value: string) => {
    setDraft((current) => ({ ...current, [key]: value }));
  };

  const handleApply = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    if (!draft.city.trim() && !coords) {
      setFormError(
        hi
          ? "शहर या क्षेत्र लिखें, या 'मेरी लोकेशन' चुनें।"
          : "Enter a city or area, or choose Use my location.",
      );
      return;
    }
    const next: ProviderFilters = {
      ...draft,
      q: draft.q.trim(),
      sort: draft.sort === "distance" && !coords ? "relevance" : draft.sort,
    };
    setDraft(next);
    setApplied(next);
    setPage(1);
    setFiltersOpen(false);
  };

  const resetAll = useCallback(() => {
    setDraft(EMPTY_FILTERS);
    setApplied(EMPTY_FILTERS);
    setPage(1);
    setFormError(null);
    setCoords(null);
    setGeoStatus("idle");
    setGeoError(null);
    setFiltersOpen(false);
  }, []);

  const removeLocation = () => {
    setCoords(null);
    setGeoStatus("idle");
    setGeoError(null);
    if (applied.sort === "distance") {
      const next = { ...applied, sort: "relevance" };
      setApplied(next);
      setDraft((current) => ({ ...current, sort: "relevance" }));
    }
    setPage(1);
  };

  const requestLocation = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGeoStatus("error");
      setGeoError(
        hi
          ? "यह ब्राउज़र लोकेशन सुविधा का समर्थन नहीं करता। आप शहर के नाम से खोज सकते हैं।"
          : "This browser does not support location access. You can still filter by city.",
      );
      return;
    }
    setGeoStatus("locating");
    setGeoError(null);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setCoords({
          lat: Math.round(position.coords.latitude * 10000) / 10000,
          lng: Math.round(position.coords.longitude * 10000) / 10000,
        });
        setRadiusKm("10");
        setGeoStatus("ready");
        setPage(1);
      },
      (geo) => {
        setGeoStatus("error");
        if (geo.code === geo.PERMISSION_DENIED) {
          setGeoError(
            hi
              ? "लोकेशन की अनुमति नहीं मिली। आप शहर के नाम से खोज सकते हैं।"
              : "Location permission was denied. You can still search by city.",
          );
        } else if (geo.code === geo.TIMEOUT) {
          setGeoError(
            hi
              ? "लोकेशन मिलने में अधिक समय लगा। पुनः प्रयास करें या शहर चुनें।"
              : "Finding your location took too long. Try again or search by city.",
          );
        } else {
          setGeoError(
            hi
              ? "आपकी लोकेशन अभी उपलब्ध नहीं है। पुनः प्रयास करें या शहर चुनें।"
              : "Your location is not available right now. Try again or search by city.",
          );
        }
      },
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 300_000 },
    );
  };

  const goToPage = (nextPage: number) => {
    setPage(nextPage);
    resultsRef.current?.scrollIntoView({ block: "start" });
  };

  const activeChips = useMemo(() => {
    const chips: string[] = [];
    if (applied.q) chips.push(`“${applied.q}”`);
    if (applied.city) chips.push(localizeCity(applied.city, lang));
    if (applied.type) chips.push(localizeProviderType(applied.type, lang));
    return chips;
  }, [applied, lang]);

  const hasAnyFilter =
    activeChips.length > 0 || coords !== null || applied.sort !== "relevance";
  const filterCount = activeChips.length + (coords ? 1 : 0);

  const mapMarkers = useMemo<MapMarkerItem[]>(
    () =>
      items.map((provider) => ({
        id: provider.id,
        slug: provider.slug,
        name: provider.name,
        subtitle: localizeProviderType(provider.type, lang),
        address:
          [provider.addressLine, localizeCity(provider.city, lang)].filter(Boolean).join(", ") ||
          undefined,
        latitude: provider.latitude,
        longitude: provider.longitude,
      })),
    [items, lang],
  );

  return (
    <div className="grid gap-6 lg:grid-cols-[19rem_minmax(0,1fr)] lg:items-start">
      {/* Filters */}
      <div className="space-y-3 lg:sticky lg:top-24">
        <Button
          variant="outline"
          className="w-full justify-between lg:hidden"
          aria-expanded={filtersOpen}
          aria-controls="provider-filters"
          onClick={() => setFiltersOpen((value) => !value)}
        >
          <span className="inline-flex items-center gap-2">
            <SlidersHorizontal aria-hidden="true" />
            {hi ? "फ़िल्टर" : "Filters"}
            {filterCount > 0 ? (
              <Badge tone="teal" size="sm">
                {filterCount}
              </Badge>
            ) : null}
          </span>
          <span className="text-xs font-normal text-muted-foreground">
            {filtersOpen ? (hi ? "छिपाएं" : "Hide") : hi ? "दिखाएं" : "Show"}
          </span>
        </Button>

        <form
          id="provider-filters"
          onSubmit={handleApply}
          className={`surface-card space-y-4 p-5 ${filtersOpen ? "block" : "hidden lg:block"}`}
          aria-label={hi ? "अस्पताल फ़िल्टर करें" : "Filter providers"}
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-sans text-base font-semibold">
              {hi ? "परिणाम सीमित करें" : "Refine results"}
            </h2>
            <Button
              variant="ghost"
              size="sm"
              onClick={resetAll}
              disabled={!hasAnyFilter && draft === EMPTY_FILTERS}
            >
              <RotateCcw aria-hidden="true" />
              {hi ? "रीसेट" : "Reset"}
            </Button>
          </div>

          <Field label={hi ? "खोजें" : "Search"}>
            {(control) => (
              <Input
                {...control}
                type="search"
                value={draft.q}
                onChange={(event) => update("q", event.target.value)}
                placeholder={hi ? "अस्पताल का नाम या क्षेत्र" : "Provider name or area"}
                maxLength={80}
              />
            )}
          </Field>

          <Field
            label={hi ? "शहर या क्षेत्र" : "City or area"}
            hint={hi ? "खोज भारत के चुने हुए क्षेत्र तक सीमित है।" : "Search is limited to the selected area in India."}
          >
            {(control) => (
              <Input
                {...control}
                type="text"
                value={draft.city}
                onChange={(event) => update("city", event.target.value)}
                placeholder={hi ? "जैसे जयपुर, राजस्थान" : "e.g. Jaipur, Rajasthan"}
                maxLength={100}
              />
            )}
          </Field>

          <Field label={hi ? "संस्थान का प्रकार" : "Provider type"}>
            {(control) => (
              <Select {...control} value={draft.type} onChange={(event) => update("type", event.target.value)}>
                <option value="">{hi ? "कोई भी प्रकार" : "Any listed type"}</option>
                {PROVIDER_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {localizeProviderType(type, lang)}
                  </option>
                ))}
              </Select>
            )}
          </Field>

          <div className="space-y-2 rounded-xl border border-border bg-muted/60 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-medium text-foreground">{hi ? "खोज का दायरा" : "Search radius"}</p>
              {coords ? (
                <button
                  type="button"
                  onClick={removeLocation}
                  className="inline-flex items-center gap-1 rounded-sm text-xs font-semibold text-primary underline-offset-2 hover:underline"
                >
                  <X className="size-3.5" aria-hidden="true" />
                  {hi ? "हटाएं" : "Remove"}
                </button>
              ) : null}
            </div>
            <Field label={hi ? "दूरी सीमा" : "Within"}>
              {(control) => (
                <Select
                  {...control}
                  value={radiusKm}
                  onChange={(event) => {
                    setRadiusKm(event.target.value);
                    setPage(1);
                  }}
                >
                  {RADIUS_OPTIONS.map((option) => (
                    <option key={option} value={option}>
                      {hi
                        ? `${option} कि.मी. (${coords ? "मेरी लोकेशन से" : "खोजे गए क्षेत्र से"})`
                        : `${option} km ${coords ? "of my location" : "of the searched area"}`}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            {coords ? (
              <p className="text-xs leading-relaxed text-muted-foreground">
                {hi
                  ? "सटीक निर्देशांक केवल इस खोज के लिए OpenStreetMap को भेजे जाते हैं और सहेजे नहीं जाते।"
                  : "Exact coordinates are sent to OpenStreetMap for this search and are not saved to your account or browser URL."}
              </p>
            ) : (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full"
                  onClick={requestLocation}
                  loading={geoStatus === "locating"}
                >
                  {geoStatus === "locating" ? null : <LocateFixed aria-hidden="true" />}
                  {geoStatus === "locating"
                    ? hi
                      ? "लोकेशन ढूंढ रहे हैं…"
                      : "Finding you…"
                    : hi
                      ? "मेरी लोकेशन उपयोग करें"
                      : "Use my location"}
                </Button>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {hi
                    ? "वैकल्पिक। आपका ब्राउज़र OpenStreetMap को अनुमानित लोकेशन भेजने से पहले अनुमति मांगेगा।"
                    : "Optional. Your browser will ask permission before sending your approximate location to OpenStreetMap."}
                </p>
              </>
            )}
            {geoError ? (
              <p role="status" className="text-xs font-medium text-destructive">
                {geoError}
              </p>
            ) : null}
          </div>

          <Field
            label={hi ? "क्रमबद्ध करें" : "Sort by"}
            hint={
              draft.sort === "distance" && coords
                ? hi
                  ? "नजदीकी अस्पताल सबसे पहले।"
                  : "Closest providers first."
                : undefined
            }
          >
            {(control) => (
              <Select {...control} value={draft.sort} onChange={(event) => update("sort", event.target.value)}>
                <option value="relevance">{hi ? "OpenStreetMap क्रम" : "OpenStreetMap order"}</option>
                <option value="name">{hi ? "नाम (A–Z)" : "Name (A–Z)"}</option>
                <option value="distance">{hi ? "दूरी" : "Distance"}</option>
              </Select>
            )}
          </Field>

          {formError ? (
            <p role="alert" className="text-xs font-medium text-destructive">
              {formError}
            </p>
          ) : null}

          <Button type="submit" className="w-full">
            <Search aria-hidden="true" />
            {hi ? "लाइव सूचियां खोजें" : "Search live listings"}
          </Button>
        </form>
      </div>

      {meta?.source ? (
        <Callout
          tone={meta.source.status === "live" ? "info" : "warning"}
          title={
            meta.source.status === "live"
              ? hi
                ? `लाइव स्रोत: ${meta.source.name}`
                : `Live source: ${meta.source.name}`
              : hi
                ? `सहेजा गया स्रोत डेटा: ${meta.source.name}`
                : `Cached source data: ${meta.source.name}`
          }
        >
          <p>
            {meta.source.status === "live"
              ? hi
                ? "OpenStreetMap से खोज पूरी हुई।"
                : "Search completed against OpenStreetMap."
              : hi
                ? "लाइव स्रोत उपलब्ध नहीं था; ये सहेजी गई OpenStreetMap सूचियां पुरानी हो सकती हैं।"
                : "The live source could not be reached; these saved OpenStreetMap listings may be out of date."}{" "}
            {hi
              ? `अंतिम जांच: ${formatDateTime(meta.source.lastFetchedAt)} (${meta.source.location})।`
              : `Last checked ${formatDateTime(meta.source.lastFetchedAt)} for ${meta.source.location}.`}
          </p>
          <p className="mt-1">
            {hi
              ? "सूचियाँ समुदाय द्वारा मैप की गई हैं और अधूरी हो सकती हैं। यह क्लिनिकल सत्यापन या शुल्क कोटेशन नहीं है। "
              : "Listings are community-mapped, may be incomplete, and are not clinical verification, opening availability, or a price quote. "}
            <a
              href={meta.source.url}
              target="_blank"
              rel="noreferrer"
              className="font-semibold underline underline-offset-2"
            >
              {meta.source.attribution}
            </a>
          </p>
        </Callout>
      ) : null}

      {!loading && !error && !meta ? (
        <Callout tone="info" title={hi ? "कहां खोजना है, चुनें" : "Choose where to search"}>
          <p>
            {hi ? (
              <>
                शहर या क्षेत्र का नाम लिखें, या <strong>मेरी लोकेशन उपयोग करें</strong> चुनें।
              </>
            ) : (
              <>
                Enter a city or area, or choose <strong>Use my location</strong>. Searches are sent to
                OpenStreetMap only after you submit.
              </>
            )}
          </p>
        </Callout>
      ) : null}

      {/* Results + Map */}
      <div ref={resultsRef} className="scroll-mt-24 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div aria-live="polite" className="text-sm text-ink-soft">
            {loading && !meta ? (
              hi ? "खोज रहे हैं…" : "Searching…"
            ) : meta ? (
              <>
                <strong className="font-semibold text-foreground">{meta.total}</strong>{" "}
                {hi
                  ? "परिणाम मिले"
                  : `provider${meta.total === 1 ? "" : "s"} found`}
                {meta.total > 0 ? (
                  <span className="text-muted-foreground">
                    {" "}
                    {hi
                      ? `· ${(meta.page - 1) * meta.pageSize + 1}–${Math.min(meta.page * meta.pageSize, meta.total)} दिखा रहे हैं`
                      : `· showing ${(meta.page - 1) * meta.pageSize + 1}–${Math.min(meta.page * meta.pageSize, meta.total)}`}
                  </span>
                ) : null}
              </>
            ) : null}
          </div>
          {hasAnyFilter ? (
            <Button variant="ghost" size="sm" onClick={resetAll}>
              <RotateCcw aria-hidden="true" />
              {hi ? "सभी हटाएं" : "Clear all"}
            </Button>
          ) : null}
        </div>

        {activeChips.length > 0 || coords ? (
          <div className="flex flex-wrap items-center gap-1.5">
            {activeChips.map((chip) => (
              <Badge key={chip} tone="teal">
                {chip}
              </Badge>
            ))}
            {coords ? (
              <Badge tone="blue">
                <MapPin aria-hidden="true" />
                {hi ? `आपकी लोकेशन से ${radiusKm} कि.मी. के भीतर` : `Within ${radiusKm} km of your location`}
              </Badge>
            ) : null}
          </div>
        ) : null}

        {error ? (
          <Callout tone="error" title={hi ? "अस्पताल लोड नहीं हो सके" : "Could not load providers"}>
            <p>{error}</p>
            <Button
              variant="outline"
              size="sm"
              className="mt-1 self-start"
              onClick={() => setReloadNonce((value) => value + 1)}
            >
              {hi ? "पुनः प्रयास करें" : "Try again"}
            </Button>
          </Callout>
        ) : null}

        <div className="grid gap-6 lg:grid-cols-[1.38fr_1fr] lg:items-start">
          <div className="min-w-0 space-y-5">
            {loading && items.length === 0 && !error ? (
              <div className="grid gap-4" aria-hidden="true">
                {[0, 1, 2, 3].map((item) => (
                  <div key={item} className="surface-card space-y-3 p-6">
                    <Skeleton className="h-5 w-24" />
                    <Skeleton className="h-6 w-3/4" />
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-4 w-5/6" />
                    <Skeleton className="h-16 w-full" />
                  </div>
                ))}
              </div>
            ) : null}

            {!error && !loading && items.length === 0 && meta ? (
              <EmptyState
                icon={SearchX}
                title={hi ? "कोई मिलान करने वाला अस्पताल नहीं मिला" : "No matching facilities found"}
                description={
                  hi
                    ? "इस क्षेत्र में OpenStreetMap पर अधिक सुविधाएं दर्ज नहीं हैं। बड़ा दायरा, दूसरा नजदीकी शहर या अलग प्रकार चुनकर देखें।"
                    : "OpenStreetMap may not have mapped facilities in this area. Try a wider radius, another nearby area, or a different provider type."
                }
                action={
                  <Button variant="outline" onClick={resetAll}>
                    <RotateCcw aria-hidden="true" />
                    {hi ? "सभी फ़िल्टर हटाएं" : "Clear all filters"}
                  </Button>
                }
              />
            ) : null}

            {items.length > 0 ? (
              <div
                className={`grid gap-4 transition-opacity ${loading ? "opacity-60" : "opacity-100"}`}
                aria-busy={loading || undefined}
              >
                {items.map((provider) => (
                  <ProviderCard key={provider.id} provider={provider} />
                ))}
              </div>
            ) : null}

            {meta && meta.totalPages > 1 && !error ? (
              <nav
                aria-label={hi ? "खोज परिणाम पृष्ठ" : "Provider results pages"}
                className="flex items-center justify-between gap-3 pt-1"
              >
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => goToPage(meta.page - 1)}
                  disabled={meta.page <= 1 || loading}
                >
                  <ChevronLeft aria-hidden="true" />
                  {hi ? "पिछला" : "Previous"}
                </Button>
                <p className="text-sm text-muted-foreground" aria-live="polite">
                  {hi ? (
                    <>
                      पृष्ठ <strong className="font-semibold text-foreground">{meta.page}</strong> / {meta.totalPages}
                    </>
                  ) : (
                    <>
                      Page <strong className="font-semibold text-foreground">{meta.page}</strong> of {meta.totalPages}
                    </>
                  )}
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => goToPage(meta.page + 1)}
                  disabled={meta.page >= meta.totalPages || loading}
                >
                  {hi ? "अगला" : "Next"}
                  <ChevronRight aria-hidden="true" />
                </Button>
              </nav>
            ) : null}
          </div>

          <section
            className="surface-card overflow-hidden p-4 lg:sticky lg:top-24"
            aria-label={hi ? "इंटरैक्टिव अस्पताल मैप" : "Interactive provider map"}
          >
            <LeafletMap
              markers={mapMarkers}
              userCoords={coords}
              heightClassName="h-64 sm:h-72 lg:h-[26rem]"
            />
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              {mapMarkers.length > 0
                ? hi
                  ? `OpenStreetMap पर ${mapMarkers.length} अस्पताल पिन दिख रहे हैं। `
                  : `Showing ${mapMarkers.length} mapped facility pin${mapMarkers.length === 1 ? "" : "s"} via OpenStreetMap. `
                : hi
                  ? "पास के अस्पताल देखने के लिए शहर चुनें या मेरी लोकेशन उपयोग करें। "
                  : "Search a city or choose Use my location to plot nearby facilities. "}
              {hi ? "मैप डेटा © " : "Tiles & data © "}
              <a
                href="https://www.openstreetmap.org/copyright"
                target="_blank"
                rel="noreferrer"
                className="underline underline-offset-2"
              >
                {hi ? "OpenStreetMap योगदानकर्ता" : "OpenStreetMap contributors"}
              </a>
              {hi
                ? "। जाने से पहले सटीक पते की पुष्टि कर लें।"
                : ". Pins are illustrative — confirm exact addresses before visiting."}
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
