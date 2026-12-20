"use client";

import {
  ArrowUpRight,
  BadgeCheck,
  Calculator,
  CheckCircle2,
  CircleAlert,
  ExternalLink,
  FileText,
  Info,
  MapPin,
  RefreshCw,
  ShieldQuestion,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import type { EstimateOption, EstimateResponse, PriceConfidence } from "@swasthya/shared";
import {
  PRICE_CONFIDENCE_LABELS,
  ROOM_CATEGORY_LABELS,
  SERVICE_CATEGORY_LABELS,
  SOURCE_TYPE_LABELS,
} from "@swasthya/shared";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Callout, MedicalDisclaimer } from "@/components/ui/callout";
import { Field, Select } from "@/components/ui/field";
import { EmptyState, LoadingState, PageHeader, SectionHeading } from "@/components/ui/primitives";
import { api, ApiError, buildQuery, errorMessage, fieldErrorMap, isAbortError } from "@/lib/api";
import { formatDate, formatDateTime, formatInr, formatInrRange, freshnessLabel } from "@/lib/format";
import { useCatalog } from "@/lib/use-catalog";
import { cn } from "@/lib/utils";

export interface EstimatorInitialForm {
  serviceId: string;
  city: string;
  roomCategory: string;
  providerType: string;
}

type Confidence = PriceConfidence;

const CONFIDENCE_TONE: Record<Confidence, "green" | "amber" | "red"> = {
  high: "green",
  medium: "amber",
  low: "red",
};

export function EstimatorClient({
  initial,
  initialProviderIds,
}: {
  initial: EstimatorInitialForm;
  initialProviderIds: string[];
}) {
  const { catalog, loading: catalogLoading, error: catalogError, reload: reloadCatalog } = useCatalog();

  const [form, setForm] = useState<EstimatorInitialForm>({
    serviceId: initial.serviceId,
    city: initial.city,
    roomCategory: initial.roomCategory,
    providerType: initial.providerType,
  });
  const [submittedForm, setSubmittedForm] = useState<EstimatorInitialForm | null>(null);
  const [restrictIds, setRestrictIds] = useState<string[]>(initialProviderIds);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [result, setResult] = useState<EstimateResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const autoRan = useRef(false);

  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  const runEstimate = useCallback(
    async (
      nextForm: EstimatorInitialForm,
      ids: string[],
      options: { updateUrl?: boolean } = {},
    ) => {
      const errors: Record<string, string[]> = {};
      if (!nextForm.serviceId) errors.serviceId = ["Choose a treatment or service."];
      if (!nextForm.city) errors.city = ["Choose a city."];
      setFieldErrors(errors);
      if (Object.keys(errors).length > 0) {
        setError(null);
        return;
      }

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setSubmittedForm(nextForm);
      setLoading(true);
      setError(null);

      if (options.updateUrl !== false) {
        const query = buildQuery({
          serviceId: nextForm.serviceId,
          city: nextForm.city,
          roomCategory: nextForm.roomCategory || undefined,
          providerType: nextForm.providerType || undefined,
          providerIds: ids.length ? ids.join(",") : undefined,
        });
        window.history.replaceState(window.history.state, "", `/estimator${query}`);
      }

      try {
        const response = await api.get<EstimateResponse>(
          "/estimates",
          {
            serviceId: nextForm.serviceId,
            city: nextForm.city,
            roomCategory: nextForm.roomCategory || undefined,
            providerType: nextForm.providerType || undefined,
            providerIds: ids.length ? ids.join(",") : undefined,
          },
          controller.signal,
        );
        setResult(response.data);
      } catch (cause) {
        if (isAbortError(cause)) return;
        setResult(null);
        setError(errorMessage(cause));
        setFieldErrors(fieldErrorMap(cause));
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    },
    [],
  );

  // Auto-run when arriving from a provider or a shared link with both required fields.
  useEffect(() => {
    if (autoRan.current) return;
    autoRan.current = true;
    const startForm: EstimatorInitialForm = {
      serviceId: initial.serviceId,
      city: initial.city,
      roomCategory: initial.roomCategory,
      providerType: initial.providerType,
    };
    if (startForm.serviceId && startForm.city) {
      setForm(startForm);
      void runEstimate(startForm, initialProviderIds, { updateUrl: false });
    }
  }, [initial, initialProviderIds, runEstimate]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void runEstimate(form, restrictIds);
  };

  const tryCity = (city: string) => {
    const next = { ...form, city };
    setForm(next);
    void runEstimate(next, restrictIds);
  };

  const compareAll = () => {
    setRestrictIds([]);
    if (submittedForm) void runEstimate(submittedForm, []);
  };

  const resetOptionalFilters = () => {
    const next = { ...form, roomCategory: "", providerType: "" };
    setForm(next);
    setRestrictIds([]);
    void runEstimate(next, []);
  };

  const servicesByCategory = useMemo(() => {
    const groups = new Map<string, NonNullable<typeof catalog>["services"]>();
    for (const service of catalog?.services ?? []) {
      const list = groups.get(service.category) ?? [];
      list.push(service);
      groups.set(service.category, list);
    }
    return [...groups.entries()];
  }, [catalog]);

  const cityOptions = useMemo(() => {
    const cities = [...(catalog?.cities ?? [])];
    if (form.city && !cities.includes(form.city)) cities.push(form.city);
    if (submittedForm?.city && !cities.includes(submittedForm.city)) cities.push(submittedForm.city);
    return cities;
  }, [catalog, form.city, submittedForm?.city]);

  return (
    <div className="page-shell space-y-7">
      <PageHeader
        eyebrow="Cost estimator"
        title="Understand the cost before you commit"
        description="Choose a treatment and city to see an itemised indicative range — procedure, consultation, diagnostics, medicines and follow-up — with confidence, sources and assumptions shown next to every number."
      />

      <Callout tone="info" title="Only source-backed prices are used" role="note">
        <p>
          OpenStreetMap provides locations, not medical tariffs. This estimator uses only current
          prices entered with a named source; when none are available, it will not invent an estimate.
          Confirm any amount with the provider before making a decision.
        </p>
      </Callout>

      {/* Form */}
      <form onSubmit={handleSubmit} className="surface-card space-y-5 p-5 sm:p-6" aria-label="Cost estimate inputs" noValidate>
        {catalogError ? (
          <Callout tone="warning" title="Could not load treatment and city lists">
            <p>{catalogError}</p>
            <Button variant="outline" size="sm" className="mt-1 self-start" onClick={reloadCatalog}>
              Try again
            </Button>
          </Callout>
        ) : null}

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <Field
            label="Treatment or service"
            required
            error={fieldErrors.serviceId?.[0]}
            className="md:col-span-2 xl:col-span-1"
          >
            {(control) => (
              <Select
                {...control}
                value={form.serviceId}
                onChange={(event) => setForm((current) => ({ ...current, serviceId: event.target.value }))}
                disabled={catalogLoading && !catalog}
              >
                <option value="">{catalogLoading && !catalog ? "Loading services…" : "Choose a service"}</option>
                {servicesByCategory.map(([category, list]) => (
                  <optgroup
                    key={category}
                    label={
                      catalog?.serviceCategories.find((item) => item.value === category)?.label ??
                      SERVICE_CATEGORY_LABELS[category as keyof typeof SERVICE_CATEGORY_LABELS] ??
                      category
                    }
                  >
                    {list.map((service) => (
                      <option key={service.id} value={service.id}>
                        {service.name}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </Select>
            )}
          </Field>

          <Field label="City" required error={fieldErrors.city?.[0]}>
            {(control) => (
              <Select
                {...control}
                value={form.city}
                onChange={(event) => setForm((current) => ({ ...current, city: event.target.value }))}
                disabled={catalogLoading && !catalog}
              >
                <option value="">{catalogLoading && !catalog ? "Loading cities…" : "Choose a city"}</option>
                {cityOptions.map((city) => (
                  <option key={city} value={city}>
                    {city}
                  </option>
                ))}
              </Select>
            )}
          </Field>

          <Field
            label="Room category"
            hint="Leave as “Standard / no room category” to use the provider's standard or day-care price. Choose a room only if you want that specific room category."
          >
            {(control) => (
              <Select
                {...control}
                value={form.roomCategory}
                onChange={(event) => setForm((current) => ({ ...current, roomCategory: event.target.value }))}
              >
                <option value="">Standard / no room category</option>
                {(catalog?.roomCategories ?? []).map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </Select>
            )}
          </Field>

          <Field
            label="Provider type"
            hint="Leave as “Any” to compare every type. Some procedures are priced only in hospitals."
          >
            {(control) => (
              <Select
                {...control}
                value={form.providerType}
                onChange={(event) => setForm((current) => ({ ...current, providerType: event.target.value }))}
              >
                <option value="">Any provider type</option>
                {(catalog?.providerTypes ?? []).map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        </div>

        {Object.keys(fieldErrors).length > 0 ? (
          <p role="alert" className="text-sm font-medium text-destructive">
            Please fix the highlighted fields and try again.
          </p>
        ) : null}

        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs leading-relaxed text-muted-foreground">
            Tip: leave <strong className="font-semibold text-ink-soft">Room category</strong> and{" "}
            <strong className="font-semibold text-ink-soft">Provider type</strong> at their defaults for the
            widest comparison.
          </p>
          <Button type="submit" loading={loading} className="shrink-0 sm:min-w-56">
            {loading ? null : <Calculator aria-hidden="true" />}
            Calculate indicative cost
          </Button>
        </div>
      </form>

      {restrictIds.length > 0 ? (
        <Callout tone="info" title="Showing one provider from the directory">
          <p>
            This estimate is limited to the provider you opened. You can widen it to compare every matching
            provider in {submittedForm?.city || form.city || "the city"}.
          </p>
          <Button variant="outline" size="sm" className="mt-1 self-start" onClick={compareAll}>
            <RefreshCw aria-hidden="true" />
            Compare all providers
          </Button>
        </Callout>
      ) : null}

      {loading ? <LoadingState label="Calculating your itemised estimate…" /> : null}

      {!loading && error ? (
        <Callout tone="error" title="Could not calculate an estimate">
          <p>{error}</p>
          {submittedForm ? (
            <Button
              variant="outline"
              size="sm"
              className="mt-1 self-start"
              onClick={() => void runEstimate(submittedForm, restrictIds)}
            >
              Try again
            </Button>
          ) : null}
        </Callout>
      ) : null}

      {!loading && !error && result && result.options.length === 0 ? (
        <EmptyState
          icon={Calculator}
          title="No active price records for this selection"
          description={
            <>
              No provider in <strong>{result.city}</strong> currently has an active, itemised price for{" "}
              <strong>{result.service.name}</strong> matching these filters (room:{" "}
              {result.roomCategory
                ? ROOM_CATEGORY_LABELS[result.roomCategory as keyof typeof ROOM_CATEGORY_LABELS] ?? result.roomCategory
                : "standard"}
              {result.providerType ? `, provider type: ${result.providerType}` : ""}). Try another city or clear
              the optional filters.
            </>
          }
          action={
            <>
              <Button variant="outline" onClick={resetOptionalFilters}>
                Clear room, type and provider filters
              </Button>
              {(catalog?.cities ?? [])
                .filter((city) => city !== result.city)
                .slice(0, 4)
                .map((city) => (
                  <Button key={city} variant="ghost" onClick={() => tryCity(city)}>
                    Try {city}
                  </Button>
                ))}
            </>
          }
        />
      ) : null}

      {!loading && !error && result && result.options.length > 0 ? (
        <EstimateResults
          result={result}
          cities={catalog?.cities ?? []}
          onCompareAll={restrictIds.length ? compareAll : undefined}
          onTryCity={tryCity}
        />
      ) : null}

      {!loading && !error && !result ? (
        <section className="surface-card space-y-3 p-6">
          <h2 className="text-xl font-semibold">What you will see</h2>
          <ul className="grid gap-2.5 text-sm leading-relaxed text-ink-soft sm:grid-cols-2">
            {[
              "An itemised range for each provider: the main procedure plus consultation, diagnostics, medicines and follow-up where priced.",
              "A confidence label that drops when components are missing or the main price record is more than a year old.",
              "Missing components listed explicitly — never silently guessed or added to the total.",
              "A ranked comparison, the assumptions behind it, and the sources with their freshness dates.",
            ].map((item) => (
              <li key={item} className="flex gap-2.5">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                {item}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

function EstimateResults({
  result,
  cities,
  onCompareAll,
  onTryCity,
}: {
  result: EstimateResponse;
  cities: string[];
  onCompareAll?: () => void;
  onTryCity: (city: string) => void;
}) {
  const [openOption, setOpenOption] = useState<string | null>(null);
  const summary = result.citySummary;

  return (
    <div className="space-y-6">
      {/* Summary */}
      <section className="surface-card space-y-5 p-5 sm:p-6" aria-labelledby="estimate-summary-heading">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">Indicative estimate</p>
            <h2 id="estimate-summary-heading" className="text-2xl font-semibold">
              {result.service.name} in {result.city}
            </h2>
            <p className="max-w-2xl text-sm leading-relaxed text-ink-soft">{result.service.description}</p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <Badge tone="teal">{SERVICE_CATEGORY_LABELS[result.service.category as keyof typeof SERVICE_CATEGORY_LABELS] ?? result.service.category}</Badge>
            {result.roomCategory ? (
              <Badge tone="neutral">
                {ROOM_CATEGORY_LABELS[result.roomCategory as keyof typeof ROOM_CATEGORY_LABELS] ?? result.roomCategory}
              </Badge>
            ) : null}
            {result.providerType ? <Badge tone="neutral">{result.providerType.replaceAll("_", " ")}</Badge> : null}
          </div>
        </div>

        {summary ? (
          <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl bg-muted p-4">
              <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Providers compared
              </dt>
              <dd className="mt-1 tabular text-2xl font-semibold text-foreground">{summary.providerCount}</dd>
              <p className="mt-0.5 text-xs text-muted-foreground">with active itemised price data</p>
            </div>
            <div className="rounded-xl bg-sage p-4">
              <dt className="text-xs font-semibold uppercase tracking-wide text-primary">Lowest range</dt>
              <dd className="tabular mt-1 text-lg font-semibold leading-snug text-foreground">
                {formatInrRange(summary.lowestMin, summary.lowestMax)}
              </dd>
              <p className="mt-0.5 text-xs text-muted-foreground">lowest minimum and lowest maximum</p>
            </div>
            <div className="rounded-xl bg-muted p-4">
              <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Median range</dt>
              <dd className="tabular mt-1 text-lg font-semibold leading-snug text-foreground">
                {formatInrRange(summary.medianMin, summary.medianMax)}
              </dd>
              <p className="mt-0.5 text-xs text-muted-foreground">middle of the options</p>
            </div>
            <div className="rounded-xl bg-muted p-4">
              <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Highest range</dt>
              <dd className="tabular mt-1 text-lg font-semibold leading-snug text-foreground">
                {formatInrRange(summary.highestMin, summary.highestMax)}
              </dd>
              <p className="mt-0.5 text-xs text-muted-foreground">highest minimum and highest maximum</p>
            </div>
          </dl>
        ) : null}

        <p className="text-xs text-muted-foreground">
          Generated {formatDateTime(result.generatedAt)}. A total range can start and end at different
          providers because the lowest minimum and lowest maximum are taken independently.
        </p>
      </section>

      {/* Comparison */}
      <section className="space-y-4" aria-label="Provider comparison">
        <SectionHeading
          title="How the options compare"
          description="Ranked by estimated midpoint (minimum + maximum ÷ 2). A confident, complete option is recommended — not simply the cheapest one."
          className="max-w-3xl"
        />
        <ol className="surface-card divide-y divide-border overflow-hidden">
          {result.comparison.map((row) => (
            <li
              key={row.providerId}
              className={cn(
                "grid gap-3 p-5 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:items-center",
                row.rank === 1 && "bg-sage/50",
              )}
            >
              <span className="flex size-9 items-center justify-center rounded-full border border-border bg-card text-sm font-semibold text-foreground">
                #{row.rank}
              </span>
              <div>
                <p className="font-sans text-base font-semibold text-foreground">{row.providerName}</p>
                <p className="mt-0.5 text-sm leading-relaxed text-ink-soft">{row.reason}</p>
              </div>
              <div className="sm:text-right">
                <p className="tabular text-base font-semibold text-foreground">
                  {formatInrRange(row.totalMin, row.totalMax)}
                </p>
                <p className="text-xs text-muted-foreground">
                  Midpoint {formatInr(row.totalMidpoint)} ·{" "}
                  <span
                    className={cn(
                      "font-medium",
                      row.confidence === "high"
                        ? "text-success"
                        : row.confidence === "medium"
                          ? "text-warning"
                          : "text-destructive",
                    )}
                  >
                    {PRICE_CONFIDENCE_LABELS[row.confidence]}
                  </span>
                </p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {/* Options */}
      <section className="space-y-4" aria-label="Itemised estimates by provider">
        <SectionHeading
          title="Itemised estimates"
          description="Each option shows every priced component, its source and what was left out."
          className="max-w-3xl"
        />

        <details className="surface-card group p-5 text-sm">
          <summary className="flex cursor-pointer items-center gap-2 font-medium text-foreground">
            <ShieldQuestion className="size-4 text-primary" aria-hidden="true" />
            How confidence levels work
          </summary>
          <ul className="mt-3 space-y-2 text-ink-soft">
            <li>
              <Badge tone="green" size="sm">High</Badge> The base price record is high confidence, every care
              component has a price, and the base record was updated within the last year.
            </li>
            <li>
              <Badge tone="amber" size="sm">Medium</Badge> One of those signals is weaker — for example a
              component is missing or the record is over a year old.
            </li>
            <li>
              <Badge tone="red" size="sm">Low</Badge> Several signals are weak; treat the range as a rough
              placeholder and confirm with the provider.
            </li>
          </ul>
        </details>

        <div className="space-y-5">
          {result.options.map((option, index) => (
            <OptionCard
              key={option.providerId}
              option={option}
              index={index}
              expanded={openOption === option.providerId}
              onToggle={() =>
                setOpenOption((current) => (current === option.providerId ? null : option.providerId))
              }
            />
          ))}
        </div>
      </section>

      {/* Assumptions */}
      <section className="grid gap-5 lg:grid-cols-2" aria-label="Assumptions and disclaimer">
        <div className="surface-card space-y-3 p-5 sm:p-6">
          <h2 className="flex items-center gap-2 font-sans text-base font-semibold">
            <Info className="size-4 text-primary" aria-hidden="true" />
            Assumptions behind this estimate
          </h2>
          <ul className="space-y-2 text-sm leading-relaxed text-ink-soft">
            {result.assumptions.map((assumption) => (
              <li key={assumption} className="flex gap-2.5">
                <span aria-hidden="true" className="mt-2 size-1.5 shrink-0 rounded-full bg-primary" />
                {assumption}
              </li>
            ))}
          </ul>
        </div>
        <div className="space-y-4">
          <MedicalDisclaimer>{result.disclaimer}</MedicalDisclaimer>
          {onCompareAll ? (
            <Button variant="outline" onClick={onCompareAll} className="w-full sm:w-auto">
              <RefreshCw aria-hidden="true" />
              Compare all providers in {result.city}
            </Button>
          ) : null}
          {cities.filter((city) => city !== result.city).length > 0 ? (
            <div className="surface-card p-5">
              <h2 className="font-sans text-base font-semibold">Not finding your city?</h2>
              <p className="mt-1 text-sm text-ink-soft">
                Try another city. Results appear only where an active, source-backed price record is
                available for this treatment.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {cities
                  .filter((city) => city !== result.city)
                  .map((city) => (
                    <Button key={city} variant="ghost" size="sm" onClick={() => onTryCity(city)}>
                      {city}
                    </Button>
                  ))}
              </div>
            </div>
          ) : null}
        </div>
      </section>
    </div>
  );
}

function OptionCard({
  option,
  index,
  expanded,
  onToggle,
}: {
  option: EstimateOption;
  index: number;
  expanded: boolean;
  onToggle: () => void;
}) {
  const headingId = `option-${option.providerId}-heading`;
  const detailsId = `option-${option.providerId}-details`;
  const pricedCount = option.items.filter((item) => item.available).length;

  return (
    <article
      className={cn(
        "surface-card overflow-hidden",
        option.recommended && "border-primary/35 ring-1 ring-primary/15",
      )}
      aria-labelledby={headingId}
    >
      <div className="space-y-4 p-5 sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-1.5">
              {option.recommended ? (
                <Badge tone="green">
                  <Sparkles aria-hidden="true" />
                  Recommended balance
                </Badge>
              ) : (
                <Badge tone="outline">Option {index + 1}</Badge>
              )}
              <Badge tone={CONFIDENCE_TONE[option.confidence]}>{PRICE_CONFIDENCE_LABELS[option.confidence]}</Badge>
              {option.isDemo ? <Badge tone="amber">Demo data</Badge> : null}
              {option.verified && !option.isDemo ? (
                <Badge tone="green">
                  <BadgeCheck aria-hidden="true" />
                  Verified listing
                </Badge>
              ) : null}
            </div>
            <h3 id={headingId} className="font-sans text-xl font-semibold text-foreground">
              <Link
                href={`/providers/${option.providerSlug}`}
                className="rounded-sm decoration-primary/40 underline-offset-4 hover:text-primary hover:underline"
              >
                {option.providerName}
              </Link>
            </h3>
            <p className="inline-flex items-start gap-1.5 text-sm text-ink-soft">
              <MapPin className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
              {option.locality}
            </p>
          </div>

          <div className="shrink-0 lg:text-right">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Indicative range
            </p>
            <p className="tabular mt-0.5 text-2xl font-semibold text-foreground sm:text-3xl">
              {formatInr(option.totalMin)} <span className="text-muted-foreground">–</span>{" "}
              {formatInr(option.totalMax)}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Midpoint {formatInr(option.totalMidpoint)} · {option.audit}
            </p>
          </div>
        </div>

        {option.missingComponents.length > 0 ? (
          <Callout
            tone="warning"
            title={`${option.missingComponents.length} component${option.missingComponents.length === 1 ? " is" : "s are"} not priced here`}
            role="note"
          >
            <p>
              Excluded from the total: <strong>{option.missingComponents.join(", ")}</strong>. Missing items
              lower the confidence — ask the provider what they would add to the bill.
            </p>
          </Callout>
        ) : (
          <p className="inline-flex items-center gap-1.5 text-sm text-success">
            <CheckCircle2 className="size-4" aria-hidden="true" />
            All care components for this treatment have a price range.
          </p>
        )}

        {/* Itemised table */}
        <div
          className="overflow-x-auto rounded-xl border border-border"
          role="region"
          aria-label={`Itemised breakdown for ${option.providerName}`}
          tabIndex={0}
        >
          <table className="w-full min-w-[620px] border-collapse text-left text-sm">
            <caption className="sr-only">
              Itemised indicative prices for {option.providerName}
            </caption>
            <thead className="bg-muted text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th scope="col" className="px-4 py-2.5 font-semibold">Component</th>
                <th scope="col" className="px-4 py-2.5 font-semibold">Qty</th>
                <th scope="col" className="px-4 py-2.5 font-semibold">Indicative range</th>
                <th scope="col" className="px-4 py-2.5 font-semibold">Source &amp; freshness</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {option.items.map((item, itemIndex) => (
                <tr key={`${item.serviceId}-${itemIndex}`} className={!item.available ? "bg-accent/40" : undefined}>
                  <td className="px-4 py-3 align-top">
                    <p className="font-medium text-foreground">
                      {item.serviceName}
                      {itemIndex === 0 ? (
                        <Badge tone="teal" size="sm" className="ml-2 align-middle">
                          Main
                        </Badge>
                      ) : null}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {SERVICE_CATEGORY_LABELS[item.category as keyof typeof SERVICE_CATEGORY_LABELS] ?? item.category}
                      {item.roomCategory
                        ? ` · ${ROOM_CATEGORY_LABELS[item.roomCategory as keyof typeof ROOM_CATEGORY_LABELS] ?? item.roomCategory}`
                        : ""}
                      {item.note ? ` · ${item.note}` : ""}
                    </p>
                  </td>
                  <td className="tabular px-4 py-3 align-top text-foreground">{item.quantity}</td>
                  <td className="tabular px-4 py-3 align-top">
                    {item.available ? (
                      <>
                        <span className="font-semibold text-foreground">
                          {formatInrRange(item.minPrice, item.maxPrice)}
                        </span>
                        {item.quantity > 1 && item.minPrice !== null && item.maxPrice !== null ? (
                          <p className="text-xs text-muted-foreground">
                            {formatInr(item.minPrice / item.quantity)}–{formatInr(item.maxPrice / item.quantity)} each
                          </p>
                        ) : null}
                      </>
                    ) : (
                      <Badge tone="amber" size="sm">
                        <CircleAlert aria-hidden="true" />
                        Not priced
                      </Badge>
                    )}
                  </td>
                  <td className="px-4 py-3 align-top text-xs text-muted-foreground">
                    {item.source ? (
                      <>
                        <p className="font-medium text-ink-soft">
                          {item.source.name}
                          {item.source.isDemo ? " (demo)" : ""}
                        </p>
                        <p className="mt-0.5">
                          {item.lastUpdatedAt ? freshnessLabel(item.lastUpdatedAt) : "No update date"} ·{" "}
                          {item.confidence ? `${PRICE_CONFIDENCE_LABELS[item.confidence].toLowerCase()}` : "unpriced"}
                        </p>
                      </>
                    ) : (
                      <span>No price record for this component</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-muted/60 font-semibold text-foreground">
                <td className="px-4 py-3" colSpan={2}>
                  Total for {pricedCount} of {option.items.length} item{option.items.length === 1 ? "" : "s"}
                </td>
                <td className="tabular px-4 py-3" colSpan={2}>
                  {formatInrRange(option.totalMin, option.totalMax)}
                  {option.missingComponents.length > 0 ? (
                    <span className="ml-2 text-xs font-normal text-warning">
                      excludes unpriced components
                    </span>
                  ) : null}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>

        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-2">
            <ButtonLink href={`/providers/${option.providerSlug}`} variant="outline" size="sm">
              View provider details
              <ArrowUpRight aria-hidden="true" />
            </ButtonLink>
            <Button
              variant="ghost"
              size="sm"
              onClick={onToggle}
              aria-expanded={expanded}
              aria-controls={detailsId}
            >
              <FileText aria-hidden="true" />
              {expanded ? "Hide confidence & sources" : "Why this estimate? Confidence & sources"}
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            {option.sourceNames.length} source{option.sourceNames.length === 1 ? "" : "s"} · data refreshed{" "}
            {formatDate(option.lastUpdatedAt)}
          </p>
        </div>

        <div id={detailsId} hidden={!expanded} className="grid gap-4 rounded-xl bg-muted/60 p-4 lg:grid-cols-2">
          <div>
            <h4 className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
              <Info className="size-4 text-primary" aria-hidden="true" />
              Confidence factors
            </h4>
            <ul className="mt-2 space-y-1.5 text-sm leading-relaxed text-ink-soft">
              {option.factors.map((factor) => (
                <li key={factor} className="flex gap-2">
                  <span aria-hidden="true" className="mt-2 size-1.5 shrink-0 rounded-full bg-primary" />
                  {factor}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h4 className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
              <ExternalLink className="size-4 text-primary" aria-hidden="true" />
              Sources &amp; freshness
            </h4>
            <p className="mt-2 text-xs text-muted-foreground">
              Price record updated {formatDate(option.lastUpdatedAt)} ({freshnessLabel(option.lastUpdatedAt)}).
              Latest source date {formatDate(option.latestSourceVerifiedAt)}.
            </p>
            <ul className="mt-2 space-y-2 text-sm">
              {option.sources.map((source) => (
                <li key={source.id} className="rounded-lg border border-border bg-card px-3 py-2">
                  <p className="flex flex-wrap items-center gap-1.5 font-medium text-foreground">
                    {source.name}
                    {source.isDemo ? (
                      <Badge tone="amber" size="sm">
                        Demo source
                      </Badge>
                    ) : null}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {source.publisher} · {SOURCE_TYPE_LABELS[source.type] ?? source.type} ·{" "}
                    {source.isDemo ? "demo source date" : "verified"}{" "}
                    {formatDate(source.lastVerifiedAt)}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </article>
  );
}
