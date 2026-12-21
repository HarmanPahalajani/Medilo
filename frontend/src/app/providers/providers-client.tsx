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
import { PROVIDER_TYPE_LABELS, PROVIDER_TYPES } from "@medilo/shared";
import { LeafletMap, type MapMarkerItem } from "@/components/leaflet-map";
import { ProviderCard } from "@/components/provider-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import { Field, Input, Select } from "@/components/ui/field";
import { EmptyState, Skeleton } from "@/components/ui/primitives";
import { api, buildQuery, errorMessage, isAbortError } from "@/lib/api";
import { formatDateTime } from "@/lib/format";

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

  // Coordinates are intentionally kept out of the URL: a precise location can
  // identify a person, so it stays in this browser tab and is sent only to the
  // distance filter for this request.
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

  // Keep shareable filters in the URL (never location coordinates).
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
      setFormError("Enter a city or area, or choose Use my location.");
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
      setGeoError("This browser does not support location access. You can still filter by city.");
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
          setGeoError("Location permission was denied. You can still search by city.");
        } else if (geo.code === geo.TIMEOUT) {
          setGeoError("Finding your location took too long. Try again or search by city.");
        } else {
          setGeoError("Your location is not available right now. Try again or search by city.");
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
    if (applied.city) chips.push(applied.city);
    if (applied.type) chips.push(PROVIDER_TYPE_LABELS[applied.type as keyof typeof PROVIDER_TYPE_LABELS] ?? applied.type);
    return chips;
  }, [applied]);

  const hasAnyFilter =
    activeChips.length > 0 || coords !== null || applied.sort !== "relevance";
  const filterCount = activeChips.length + (coords ? 1 : 0);

  const mapMarkers = useMemo<MapMarkerItem[]>(
    () =>
      items.map((provider) => ({
        id: provider.id,
        slug: provider.slug,
        name: provider.name,
        subtitle: PROVIDER_TYPE_LABELS[provider.type] ?? provider.type,
        address: [provider.addressLine, provider.city].filter(Boolean).join(", ") || undefined,
        latitude: provider.latitude,
        longitude: provider.longitude,
      })),
    [items],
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
            Filters
            {filterCount > 0 ? (
              <Badge tone="teal" size="sm">
                {filterCount}
              </Badge>
            ) : null}
          </span>
          <span className="text-xs font-normal text-muted-foreground">
            {filtersOpen ? "Hide" : "Show"}
          </span>
        </Button>

        <form
          id="provider-filters"
          onSubmit={handleApply}
          className={`surface-card space-y-4 p-5 ${filtersOpen ? "block" : "hidden lg:block"}`}
          aria-label="Filter providers"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-sans text-base font-semibold">Refine results</h2>
            <Button variant="ghost" size="sm" onClick={resetAll} disabled={!hasAnyFilter && draft === EMPTY_FILTERS}>
              <RotateCcw aria-hidden="true" />
              Reset
            </Button>
          </div>

          <Field label="Search">
            {(control) => (
              <Input
                {...control}
                type="search"
                value={draft.q}
                onChange={(event) => update("q", event.target.value)}
                placeholder="Provider name or area"
                maxLength={80}
              />
            )}
          </Field>

          <Field label="City or area" hint="Search is limited to the selected area in India.">
            {(control) => (
              <Input
                {...control}
                type="text"
                value={draft.city}
                onChange={(event) => update("city", event.target.value)}
                placeholder="e.g. Jaipur, Rajasthan"
                maxLength={100}
              />
            )}
          </Field>

          <Field label="Provider type">
            {(control) => (
              <Select {...control} value={draft.type} onChange={(event) => update("type", event.target.value)}>
                <option value="">Any listed type</option>
                {PROVIDER_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {PROVIDER_TYPE_LABELS[type]}
                  </option>
                ))}
              </Select>
            )}
          </Field>

          <div className="space-y-2 rounded-xl border border-border bg-muted/60 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-medium text-foreground">Search radius</p>
              {coords ? (
                <button
                  type="button"
                  onClick={removeLocation}
                  className="inline-flex items-center gap-1 rounded-sm text-xs font-semibold text-primary underline-offset-2 hover:underline"
                >
                  <X className="size-3.5" aria-hidden="true" />
                  Remove
                </button>
              ) : null}
            </div>
            <Field label="Within">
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
                      {option} km {coords ? "of my location" : "of the searched area"}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            {coords ? (
              <p className="text-xs leading-relaxed text-muted-foreground">
                Exact coordinates are sent to OpenStreetMap for this search and are not saved to your
                account or browser URL.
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
                  {geoStatus === "locating" ? "Finding you…" : "Use my location"}
                </Button>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Optional. Your browser will ask permission before sending your approximate location
                  to OpenStreetMap.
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
            label="Sort by"
            hint={draft.sort === "distance" && coords ? "Closest providers first." : undefined}
          >
            {(control) => (
              <Select {...control} value={draft.sort} onChange={(event) => update("sort", event.target.value)}>
                <option value="relevance">OpenStreetMap order</option>
                <option value="name">Name (A–Z)</option>
                <option value="distance">Distance</option>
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
            Search live listings
          </Button>
        </form>
      </div>

      {meta?.source ? (
        <Callout
          tone={meta.source.status === "live" ? "info" : "warning"}
          title={
            meta.source.status === "live"
              ? `Live source: ${meta.source.name}`
              : `Cached source data: ${meta.source.name}`
          }
        >
          <p>
            {meta.source.status === "live"
              ? "Search completed against OpenStreetMap."
              : "The live source could not be reached; these saved OpenStreetMap listings may be out of date."}{" "}
            Last checked {formatDateTime(meta.source.lastFetchedAt)} for {meta.source.location}.
          </p>
          <p className="mt-1">
            Listings are community-mapped, may be incomplete, and are not clinical verification,
            opening availability, or a price quote.{" "}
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
        <Callout tone="info" title="Choose where to search">
          <p>
            Enter a city or area, or choose <strong>Use my location</strong>. Searches are sent to
            OpenStreetMap only after you submit.
          </p>
        </Callout>
      ) : null}

      {/* Results + Map (list-first on mobile; 58% / 42% sticky map split on desktop) */}
      <div ref={resultsRef} className="scroll-mt-24 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div aria-live="polite" className="text-sm text-ink-soft">
            {loading && !meta ? (
              "Searching…"
            ) : meta ? (
              <>
                <strong className="font-semibold text-foreground">{meta.total}</strong> provider
                {meta.total === 1 ? "" : "s"} found
                {meta.total > 0 ? (
                  <span className="text-muted-foreground">
                    {" "}
                    · showing {(meta.page - 1) * meta.pageSize + 1}–
                    {Math.min(meta.page * meta.pageSize, meta.total)}
                  </span>
                ) : null}
              </>
            ) : null}
          </div>
          {hasAnyFilter ? (
            <Button variant="ghost" size="sm" onClick={resetAll}>
              <RotateCcw aria-hidden="true" />
              Clear all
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
                Within {radiusKm} km of your location
              </Badge>
            ) : null}
          </div>
        ) : null}

        {error ? (
          <Callout tone="error" title="Could not load providers">
            <p>{error}</p>
            <Button
              variant="outline"
              size="sm"
              className="mt-1 self-start"
              onClick={() => setReloadNonce((value) => value + 1)}
            >
              Try again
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
                title="No matching facilities found"
                description="OpenStreetMap may not have mapped facilities in this area. Try a wider radius, another nearby area, or a different provider type."
                action={
                  <Button variant="outline" onClick={resetAll}>
                    <RotateCcw aria-hidden="true" />
                    Clear all filters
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
              <nav aria-label="Provider results pages" className="flex items-center justify-between gap-3 pt-1">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => goToPage(meta.page - 1)}
                  disabled={meta.page <= 1 || loading}
                >
                  <ChevronLeft aria-hidden="true" />
                  Previous
                </Button>
                <p className="text-sm text-muted-foreground" aria-live="polite">
                  Page <strong className="font-semibold text-foreground">{meta.page}</strong> of {meta.totalPages}
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => goToPage(meta.page + 1)}
                  disabled={meta.page >= meta.totalPages || loading}
                >
                  Next
                  <ChevronRight aria-hidden="true" />
                </Button>
              </nav>
            ) : null}
          </div>

          <section
            className="surface-card overflow-hidden p-4 lg:sticky lg:top-24"
            aria-label="Interactive provider map"
          >
            <LeafletMap
              markers={mapMarkers}
              userCoords={coords}
              heightClassName="h-64 sm:h-72 lg:h-[26rem]"
            />
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              {mapMarkers.length > 0
                ? `Showing ${mapMarkers.length} mapped facility pin${mapMarkers.length === 1 ? "" : "s"} via OpenStreetMap. `
                : "Search a city or choose Use my location to plot nearby facilities. "}
              Tiles &amp; data &copy;{" "}
              <a
                href="https://www.openstreetmap.org/copyright"
                target="_blank"
                rel="noreferrer"
                className="underline underline-offset-2"
              >
                OpenStreetMap contributors
              </a>
              . Pins are illustrative — confirm exact addresses before visiting.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
