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
  ShieldCheck,
  ShieldQuestion,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import type {
  EstimateOption,
  EstimateResponse,
  MlQuantilePrediction,
  PriceConfidence,
} from "@medilo/shared";
import {
  PRICE_CONFIDENCE_LABELS,
  ROOM_CATEGORY_LABELS,
  SERVICE_CATEGORY_LABELS,
  SOURCE_TYPE_LABELS,
  SYNTHETIC_SAMPLE_QUOTE_LABEL,
} from "@medilo/shared";
import { Medilo3DMoment } from "@/components/medilo-3d-moment";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Callout, MedicalDisclaimer } from "@/components/ui/callout";
import { Field, Select } from "@/components/ui/field";
import { LoadingState, PageHeader, SectionHeading } from "@/components/ui/primitives";
import { api, buildQuery, errorMessage, fieldErrorMap, isAbortError } from "@/lib/api";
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
  const [mlRange, setMlRange] = useState<MlQuantilePrediction | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const autoRan = useRef(false);

  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  const estimatorServices = useMemo(
    () => (catalog?.services ?? []).filter((service) => service.category !== "medicine"),
    [catalog],
  );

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
      setMlRange(null);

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

        // Supplementary ML statistical quantile range (never replaces Public reference)
        try {
          const mlRes = await api.post<MlQuantilePrediction>(
            "/estimates/predict",
            {
              serviceId: response.data.service.id,
              city: response.data.city,
              roomCategory: nextForm.roomCategory || undefined,
              providerType: nextForm.providerType || undefined,
            },
            controller.signal,
          );
          if (!controller.signal.aborted) {
            setMlRange(mlRes.data);
          }
        } catch (mlCause) {
          if (!isAbortError(mlCause)) {
            setMlRange(null);
          }
        }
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

  // Auto-populate defaults when arriving without serviceId/city (e.g. /estimator or ?city=Jaipur) and run immediately.
  useEffect(() => {
    if (autoRan.current) return;
    if (initial.serviceId && initial.city) {
      autoRan.current = true;
      setForm(initial);
      void runEstimate(initial, initialProviderIds, { updateUrl: false });
      return;
    }
    if (!catalog || estimatorServices.length === 0 || catalog.cities.length === 0) return;

    autoRan.current = true;
    const defaultService =
      estimatorServices.find((service) => service.id === initial.serviceId) ??
      estimatorServices.find((service) => service.slug === "cataract-surgery") ??
      estimatorServices[0]!;
    const defaultCity =
      initial.city ||
      (catalog.cities.includes("Jaipur") ? "Jaipur" : catalog.cities[0]!);

    const startForm: EstimatorInitialForm = {
      serviceId: defaultService.id,
      city: defaultCity,
      roomCategory: initial.roomCategory,
      providerType: initial.providerType,
    };
    setForm(startForm);
    void runEstimate(startForm, initialProviderIds, { updateUrl: false });
  }, [catalog, estimatorServices, initial, initialProviderIds, runEstimate]);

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
    const groups = new Map<string, typeof estimatorServices>();
    for (const service of estimatorServices) {
      const list = groups.get(service.category) ?? [];
      list.push(service);
      groups.set(service.category, list);
    }
    return [...groups.entries()];
  }, [estimatorServices]);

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
        description="Every treatment and city shows its verified official public reference tariff (AB PM-JAY HBP 2022 / CGHS Oct 2025) for that city's official tier, separated clearly from assumed private multipliers and synthetic sample quotes."
        actions={<Medilo3DMoment variant="estimator" />}
      />

      <Callout tone="info" title="Source transparency: official schedules vs synthetic data" role="note">
        <p>
          Public reference breakdowns use official AB PM-JAY HBP 2022 and CGHS Oct 2025 schedules mapped to
          the verified Tier I / II / III city list. Unlisted items are marked{" "}
          <strong>UNVERIFIED</strong>. Assumed private ranges and synthetic sample hospital listings are
          clearly labeled and never presented as real quotes.
        </p>
      </Callout>

      {/* 36% Form / 64% Results split on desktop; 0px overflow on mobile */}
      <div className="grid gap-6 lg:grid-cols-[0.56fr_1fr] lg:items-start">
        <form
          onSubmit={handleSubmit}
          className="surface-card min-w-0 space-y-5 p-5 sm:p-6 lg:sticky lg:top-24"
          aria-label="Cost estimate inputs"
          noValidate
        >
          {catalogError ? (
            <Callout tone="warning" title="Could not load treatment and city lists">
              <p>{catalogError}</p>
              <Button variant="outline" size="sm" className="mt-1 self-start" onClick={reloadCatalog}>
                Try again
              </Button>
            </Callout>
          ) : null}

          <div className="grid gap-4">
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
            hint="CGHS base rates correspond to Semi-Private Ward (-5% General Ward, +5% Private Ward on inpatient packages)."
          >
            {(control) => (
              <Select
                {...control}
                value={form.roomCategory}
                onChange={(event) => setForm((current) => ({ ...current, roomCategory: event.target.value }))}
              >
                <option value="">Standard / Semi-Private base</option>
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
            hint="Filters synthetic sample quotes below. Official public reference stays visible for all choices."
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

          <div className="space-y-3">
            <Button type="submit" loading={loading} className="w-full">
              {loading ? null : <Calculator aria-hidden="true" />}
              Calculate indicative cost
            </Button>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Covers {estimatorServices.length} verified core services across all supported cities.
            </p>
          </div>
        </form>

        <div className="min-w-0 space-y-6">

      {restrictIds.length > 0 ? (
        <Callout tone="info" title="Showing one provider from the directory">
          <p>
            Synthetic sample quotes below are limited to the provider you opened. Public reference figures
            still reflect the full {submittedForm?.city || form.city || "city"} tier schedule.
          </p>
          <Button variant="outline" size="sm" className="mt-1 self-start" onClick={compareAll}>
            <RefreshCw aria-hidden="true" />
            Compare all providers
          </Button>
        </Callout>
      ) : null}

      {loading ? <LoadingState label="Calculating official reference and itemised breakdown…" /> : null}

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

      {!loading && !error && result ? (
        <EstimateResults
          result={result}
          mlRange={mlRange}
          cities={catalog?.cities ?? []}
          onCompareAll={restrictIds.length ? compareAll : undefined}
          onResetOptional={
            result.roomCategory || result.providerType ? resetOptionalFilters : undefined
          }
          onTryCity={tryCity}
        />
      ) : null}
        </div>
      </div>
    </div>
  );
}

function EstimateResults({
  result,
  mlRange,
  cities,
  onCompareAll,
  onResetOptional,
  onTryCity,
}: {
  result: EstimateResponse;
  mlRange: MlQuantilePrediction | null;
  cities: string[];
  onCompareAll?: () => void;
  onResetOptional?: () => void;
  onTryCity: (city: string) => void;
}) {
  const [openOption, setOpenOption] = useState<string | null>(null);
  const { publicReference, privateAssumption, cityTier } = result;
  const summary = result.citySummary;

  return (
    <div className="space-y-6">
      {/* Header + Public Reference + Assumed Private Estimate */}
      <section className="surface-card space-y-6 p-5 sm:p-6" aria-labelledby="estimate-summary-heading">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1.5">
            <h2 id="estimate-summary-heading" className="text-2xl font-semibold">
              {result.service.name} in {result.city}
            </h2>
            <p className="max-w-2xl text-sm leading-relaxed text-ink-soft">{result.service.description}</p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <Badge tone={cityTier.tier === "UNVERIFIED" ? "amber" : "teal"}>
              <ShieldCheck aria-hidden="true" />
              {cityTier.tierLabel}
            </Badge>
            <Badge tone="outline">
              {SERVICE_CATEGORY_LABELS[result.service.category as keyof typeof SERVICE_CATEGORY_LABELS] ??
                result.service.category}
            </Badge>
            {result.roomCategory ? (
              <Badge tone="neutral">
                {ROOM_CATEGORY_LABELS[result.roomCategory as keyof typeof ROOM_CATEGORY_LABELS] ??
                  result.roomCategory}
              </Badge>
            ) : null}
            {result.providerType ? <Badge tone="neutral">{result.providerType.replaceAll("_", " ")}</Badge> : null}
          </div>
        </div>

        {/* Section 1: Public Reference (PM-JAY HBP 2022 / CGHS 2025) */}
        <div className="space-y-4 rounded-xl border border-primary/25 bg-sage/45 p-4 sm:p-5">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-lg font-semibold text-foreground">{publicReference.label}</h3>
              <p className="text-xs text-ink-soft">
                Official rate card for {cityTier.city} ({cityTier.tierLabel}, {cityTier.classificationRef}).
              </p>
            </div>
            <Badge tone={publicReference.verificationStatus === "UNVERIFIED" ? "amber" : "green"}>
              {publicReference.verificationStatus === "UNVERIFIED"
                ? "UNVERIFIED"
                : publicReference.verificationStatus === "verified"
                  ? "Verified PM-JAY + CGHS"
                  : "Verified CGHS 2025"}
            </Badge>
          </div>

          <dl className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-lg border border-border bg-card p-3.5">
              <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                PM-JAY HBP 2022 ({cityTier.tierLabel})
              </dt>
              <dd className="tabular mt-1 text-xl font-semibold text-foreground">
                {publicReference.pmjayPackageTotalInr !== null
                  ? formatInr(publicReference.pmjayPackageTotalInr)
                  : "UNVERIFIED"}
              </dd>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {publicReference.pmjay ? (
                  <>
                    Code <strong>{publicReference.pmjay.procedureCode}</strong> · T1{" "}
                    {publicReference.pmjay.tier1RateInr !== null
                      ? formatInr(publicReference.pmjay.tier1RateInr)
                      : "UNVERIFIED"}{" "}
                    / T2{" "}
                    {publicReference.pmjay.tier2RateInr !== null
                      ? formatInr(publicReference.pmjay.tier2RateInr)
                      : "UNVERIFIED"}{" "}
                    / T3{" "}
                    {publicReference.pmjay.tier3RateInr !== null
                      ? formatInr(publicReference.pmjay.tier3RateInr)
                      : "UNVERIFIED"}
                  </>
                ) : (
                  "Standalone OPD rate not listed in inpatient HBP 2022"
                )}
              </p>
            </div>

            <div className="rounded-lg border border-border bg-card p-3.5">
              <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                CGHS 2025 Itemised (Non-NABH)
              </dt>
              <dd className="tabular mt-1 text-xl font-semibold text-foreground">
                {publicReference.totalNonNabhInr !== null
                  ? formatInr(publicReference.totalNonNabhInr)
                  : "UNVERIFIED"}
              </dd>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {publicReference.cghs
                  ? `Main code ${publicReference.cghs.procedureCode} (${formatInr(publicReference.cghs.appliedNonNabhInr)} main + components)`
                  : "Not listed in CGHS rate table"}
              </p>
            </div>

            <div className="rounded-lg border border-primary/30 bg-card p-3.5">
              <dt className="text-xs font-semibold uppercase tracking-wide text-primary">
                CGHS 2025 Itemised (NABH)
              </dt>
              <dd className="tabular mt-1 text-xl font-semibold text-foreground">
                {publicReference.totalNabhInr !== null
                  ? formatInr(publicReference.totalNabhInr)
                  : "UNVERIFIED"}
              </dd>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {publicReference.cghs
                  ? `Main code ${publicReference.cghs.procedureCode} (${formatInr(publicReference.cghs.appliedNabhInr)} main + components)`
                  : "Not listed in CGHS rate table"}
              </p>
            </div>
          </dl>

          {publicReference.roomAdjustmentNote ? (
            <p className="text-xs text-ink-soft">{publicReference.roomAdjustmentNote}</p>
          ) : null}

          {publicReference.pmjay?.implantNote ? (
            <p className="text-xs font-medium text-ink-soft">
              Implant / hardware note: {publicReference.pmjay.implantNote}
            </p>
          ) : null}

          {/* Itemised Official Breakdown Table */}
          <div
            className="overflow-x-auto rounded-xl border border-border bg-card"
            role="region"
            aria-label={`Itemised ${publicReference.label} table`}
            tabIndex={0}
          >
            <table className="w-full min-w-[660px] border-collapse text-left text-sm">
              <caption className="sr-only">
                Itemised {publicReference.label} rates for {result.service.name} in {result.city}
              </caption>
              <thead className="bg-muted text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th scope="col" className="px-4 py-2.5 font-semibold">Item &amp; official code</th>
                  <th scope="col" className="px-4 py-2.5 font-semibold">Qty</th>
                  <th scope="col" className="px-4 py-2.5 font-semibold">PM-JAY HBP 2022</th>
                  <th scope="col" className="px-4 py-2.5 font-semibold">CGHS Non-NABH</th>
                  <th scope="col" className="px-4 py-2.5 font-semibold">CGHS NABH</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {publicReference.items.map((item) => (
                  <tr
                    key={`${item.serviceId}-${item.isMainProcedure ? "main" : "sub"}`}
                    className={item.verificationStatus === "UNVERIFIED" ? "bg-accent/35" : undefined}
                  >
                    <td className="px-4 py-3 align-top">
                      <p className="font-medium text-foreground">
                        {item.serviceName}
                        {item.isMainProcedure ? (
                          <Badge tone="teal" size="sm" className="ml-2 align-middle">
                            Main
                          </Badge>
                        ) : null}
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {item.cghsCode ? `CGHS [${item.cghsCode}]` : "CGHS UNVERIFIED"}
                        {" · "}
                        {item.pmjayCode ? `PM-JAY [${item.pmjayCode}]` : "PM-JAY UNVERIFIED"}
                      </p>
                      {item.note ? <p className="mt-0.5 text-xs text-muted-foreground">{item.note}</p> : null}
                    </td>
                    <td className="tabular px-4 py-3 align-top text-foreground">{item.quantity}</td>
                    <td className="tabular px-4 py-3 align-top text-foreground">
                      {item.pmjayTierRateInr !== null ? (
                        formatInr(item.pmjayTierRateInr)
                      ) : (
                        <Badge tone="amber" size="sm">UNVERIFIED</Badge>
                      )}
                    </td>
                    <td className="tabular px-4 py-3 align-top text-foreground">
                      {item.appliedTotalNonNabhInr !== null ? (
                        formatInr(item.appliedTotalNonNabhInr)
                      ) : (
                        <Badge tone="amber" size="sm">UNVERIFIED</Badge>
                      )}
                    </td>
                    <td className="tabular px-4 py-3 align-top font-semibold text-foreground">
                      {item.appliedTotalNabhInr !== null ? (
                        formatInr(item.appliedTotalNabhInr)
                      ) : (
                        <Badge tone="amber" size="sm">UNVERIFIED</Badge>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-muted/70 font-semibold text-foreground">
                  <td className="px-4 py-3" colSpan={2}>
                    Itemised public reference total ({cityTier.tierLabel})
                  </td>
                  <td className="tabular px-4 py-3">
                    {publicReference.pmjayPackageTotalInr !== null
                      ? formatInr(publicReference.pmjayPackageTotalInr)
                      : "UNVERIFIED"}
                  </td>
                  <td className="tabular px-4 py-3">
                    {publicReference.totalNonNabhInr !== null
                      ? formatInr(publicReference.totalNonNabhInr)
                      : "UNVERIFIED"}
                  </td>
                  <td className="tabular px-4 py-3">
                    {publicReference.totalNabhInr !== null
                      ? formatInr(publicReference.totalNabhInr)
                      : "UNVERIFIED"}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
            {publicReference.sources.map((src) => (
              <a
                key={src.id}
                href={src.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 underline decoration-primary/40 underline-offset-2 hover:text-primary"
              >
                {src.name} (retrieved {src.retrievedAt})
                <ExternalLink className="size-3" aria-hidden="true" />
              </a>
            ))}
          </div>
        </div>

        {/* Section 2: Assumed Private Market Range + Optional Supplementary ML Range */}
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-xl border border-amber-500/30 bg-amber-50/40 p-4 dark:bg-amber-950/15">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-sans text-base font-semibold text-foreground">
                {privateAssumption.label}
              </h3>
              <Badge tone="amber" size="sm">
                Assumption only · {privateAssumption.assumedMultiplier}x
              </Badge>
            </div>
            <p className="tabular mt-2 text-2xl font-semibold text-foreground">
              {privateAssumption.estimatedMinInr !== null && privateAssumption.estimatedMaxInr !== null
                ? formatInrRange(privateAssumption.estimatedMinInr, privateAssumption.estimatedMaxInr)
                : "UNVERIFIED"}
            </p>
            <p className="mt-1 text-xs text-ink-soft">
              Midpoint {formatInr(privateAssumption.estimatedMidInr)} ({privateAssumption.minMultiplier}x–
              {privateAssumption.maxMultiplier}x around{" "}
              <code>{privateAssumption.assumedMultiplierConstantName}</code> ={" "}
              {privateAssumption.assumedMultiplier}x over {privateAssumption.basisLabel} of{" "}
              {formatInr(privateAssumption.basisAmountInr)}).
            </p>
            <p className="mt-2 text-xs text-muted-foreground">{privateAssumption.disclaimer}</p>
          </div>

          <div className="rounded-xl border border-border bg-muted/45 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-1.5 font-sans text-base font-semibold text-foreground">
                <TrendingUp className="size-4 text-primary" aria-hidden="true" />
                ML statistical range (supplementary)
              </h3>
              <Badge tone="neutral" size="sm">
                {mlRange ? `${mlRange.sampleCount} samples` : "Calculating…"}
              </Badge>
            </div>
            {mlRange && mlRange.sampleCount > 0 ? (
              <>
                <p className="tabular mt-2 text-2xl font-semibold text-foreground">
                  {formatInrRange(mlRange.p25Inr, mlRange.p75Inr)}
                </p>
                <p className="mt-1 text-xs text-ink-soft">
                  P50 median {formatInr(mlRange.p50Inr)} · model {mlRange.modelVersion} ({mlRange.confidence}{" "}
                  sample). Adds a statistical quantile band without replacing the official public reference.
                </p>
              </>
            ) : (
              <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                {mlRange
                  ? "No seeded or community tariff samples yet for this procedure in ML training pool. The verified Public reference above remains the primary benchmark."
                  : "Loading supplementary statistical range…"}
              </p>
            )}
          </div>
        </div>

        <p className="text-xs text-muted-foreground">
          Generated {formatDateTime(result.generatedAt)}.
        </p>
      </section>

      {/* Section 3: Synthetic Sample Quotes from Seeded Hospitals */}
      <section className="space-y-4" aria-label="Synthetic sample quotes by provider">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <SectionHeading
            title="Provider breakdown · Synthetic sample quote"
            description="Existing seeded demo listings in this city. Medilo never fabricates new hospitals or real provider quotes."
            className="max-w-3xl"
          />
          <Badge tone="amber">{SYNTHETIC_SAMPLE_QUOTE_LABEL}</Badge>
        </div>

        {result.options.length === 0 ? (
          <div className="surface-card space-y-3 p-5">
            <p className="text-sm font-medium text-foreground">
              No {SYNTHETIC_SAMPLE_QUOTE_LABEL.toLowerCase()} records in {result.city} for{" "}
              {result.service.name}
              {result.roomCategory || result.providerType ? " with current room/type filters" : ""}.
            </p>
            <p className="text-xs leading-relaxed text-ink-soft">
              Your itemized <strong>{publicReference.label}</strong> and{" "}
              <strong>{privateAssumption.label}</strong> above are complete and ready to use.
            </p>
            <div className="flex flex-wrap gap-2">
              {onResetOptional ? (
                <Button variant="outline" size="sm" onClick={onResetOptional}>
                  Clear optional room/type filters
                </Button>
              ) : null}
              {cities
                .filter((city) => city !== result.city)
                .slice(0, 4)
                .map((city) => (
                  <Button key={city} variant="ghost" size="sm" onClick={() => onTryCity(city)}>
                    Try {city}
                  </Button>
                ))}
            </div>
          </div>
        ) : (
          <>
            {summary ? (
              <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-xl bg-muted p-4">
                  <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Synthetic quotes
                  </dt>
                  <dd className="mt-1 tabular text-2xl font-semibold text-foreground">
                    {summary.providerCount}
                  </dd>
                  <p className="mt-0.5 text-xs text-muted-foreground">seeded demo providers</p>
                </div>
                <div className="rounded-xl bg-sage p-4">
                  <dt className="text-xs font-semibold uppercase tracking-wide text-primary">Lowest quote</dt>
                  <dd className="tabular mt-1 text-lg font-semibold leading-snug text-foreground">
                    {formatInrRange(summary.lowestMin, summary.lowestMax)}
                  </dd>
                  <p className="mt-0.5 text-xs text-muted-foreground">{SYNTHETIC_SAMPLE_QUOTE_LABEL}</p>
                </div>
                <div className="rounded-xl bg-muted p-4">
                  <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Median quote
                  </dt>
                  <dd className="tabular mt-1 text-lg font-semibold leading-snug text-foreground">
                    {formatInrRange(summary.medianMin, summary.medianMax)}
                  </dd>
                  <p className="mt-0.5 text-xs text-muted-foreground">{SYNTHETIC_SAMPLE_QUOTE_LABEL}</p>
                </div>
                <div className="rounded-xl bg-muted p-4">
                  <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Highest quote
                  </dt>
                  <dd className="tabular mt-1 text-lg font-semibold leading-snug text-foreground">
                    {formatInrRange(summary.highestMin, summary.highestMax)}
                  </dd>
                  <p className="mt-0.5 text-xs text-muted-foreground">{SYNTHETIC_SAMPLE_QUOTE_LABEL}</p>
                </div>
              </dl>
            ) : null}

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
          </>
        )}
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
              <h2 className="font-sans text-base font-semibold">Compare another city tier or market</h2>
              <p className="mt-1 text-sm text-ink-soft">
                Official reference tariffs update immediately for every supported city.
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
              <Badge tone="amber">{option.quoteLabel || SYNTHETIC_SAMPLE_QUOTE_LABEL}</Badge>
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
              {option.quoteLabel || SYNTHETIC_SAMPLE_QUOTE_LABEL}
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
              Itemised synthetic sample prices for {option.providerName}
            </caption>
            <thead className="bg-muted text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th scope="col" className="px-4 py-2.5 font-semibold">Component</th>
                <th scope="col" className="px-4 py-2.5 font-semibold">Qty</th>
                <th scope="col" className="px-4 py-2.5 font-semibold">Synthetic sample range</th>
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
                          {item.source.isDemo ? " (synthetic)" : ""}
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
                        {SYNTHETIC_SAMPLE_QUOTE_LABEL}
                      </Badge>
                    ) : null}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {source.publisher} · {SOURCE_TYPE_LABELS[source.type] ?? source.type} ·{" "}
                    {source.isDemo ? "synthetic record date" : "verified"}{" "}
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
