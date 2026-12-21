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
  localizeSourceType,
  localizeTierLabel,
} from "@/lib/localize-data";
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
  const { lang, L } = useLanguage();
  const hi = lang === "hi";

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
      if (!nextForm.serviceId) {
        errors.serviceId = [L("Choose a treatment or service.", "कोई इलाज या सेवा चुनें।")];
      }
      if (!nextForm.city) {
        errors.city = [L("Choose a city.", "कोई शहर चुनें।")];
      }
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
    [L],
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
        eyebrow={L("Cost estimator", "खर्च अनुमान")}
        title={L("Understand the cost before you commit", "इलाज से पहले अनुमानित खर्च समझें")}
        description={L(
          "Every treatment and city shows its verified official public reference tariff (AB PM-JAY HBP 2022 / CGHS Oct 2025) for that city's official tier, separated clearly from assumed private multipliers and synthetic sample quotes.",
          "हर इलाज और शहर के लिए आधिकारिक सरकारी संदर्भ दरें (AB PM-JAY HBP 2022 / CGHS अक्टूबर 2025) उस शहर के आधिकारिक टियर के अनुसार दिखाई जाती हैं, जिन्हें अनुमानित निजी दरों और सिंथेटिक नमूना कोट्स से स्पष्ट रूप से अलग रखा गया है।",
        )}
        actions={<Medilo3DMoment variant="estimator" />}
      />

      <Callout
        tone="info"
        title={L("Source transparency: official schedules vs synthetic data", "स्रोत पारदर्शिता: सरकारी दर सूची बनाम नमूना डेटा")}
        role="note"
      >
        <p>
          {hi ? (
            <>
              सरकारी संदर्भ विवरण आधिकारिक AB PM-JAY HBP 2022 और CGHS अक्टूबर 2025 दर सूचियों पर आधारित
              है जो सत्यापित टियर I / II / III शहरों से जुड़े हैं। असूचीबद्ध मदें{" "}
              <strong>असत्यापित</strong> चिह्नित हैं। अनुमानित निजी सीमाएं और नमूना अस्पताल कोट्स स्पष्ट रूप
              से अलग दिखाए जाते हैं।
            </>
          ) : (
            <>
              Public reference breakdowns use official AB PM-JAY HBP 2022 and CGHS Oct 2025 schedules mapped to
              the verified Tier I / II / III city list. Unlisted items are marked{" "}
              <strong>UNVERIFIED</strong>. Assumed private ranges and synthetic sample hospital listings are
              clearly labeled and never presented as real quotes.
            </>
          )}
        </p>
      </Callout>

      {/* 36% Form / 64% Results split on desktop; 0px overflow on mobile */}
      <div className="grid gap-6 lg:grid-cols-[0.56fr_1fr] lg:items-start">
        <form
          onSubmit={handleSubmit}
          className="surface-card min-w-0 space-y-5 p-5 sm:p-6 lg:sticky lg:top-24"
          aria-label={L("Cost estimate inputs", "खर्च अनुमान इनपुट")}
          noValidate
        >
          {catalogError ? (
            <Callout tone="warning" title={L("Could not load treatment and city lists", "इलाज और शहर की सूची लोड नहीं हो सकी")}>
              <p>{catalogError}</p>
              <Button variant="outline" size="sm" className="mt-1 self-start" onClick={reloadCatalog}>
                {L("Try again", "पुनः प्रयास करें")}
              </Button>
            </Callout>
          ) : null}

          <div className="grid gap-4">
          <Field
            label={L("Treatment or service", "इलाज या सेवा")}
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
                <option value="">
                  {catalogLoading && !catalog
                    ? L("Loading services…", "सेवाएं लोड हो रही हैं…")
                    : L("Choose a service", "एक सेवा चुनें")}
                </option>
                {servicesByCategory.map(([category, list]) => (
                  <optgroup
                    key={category}
                    label={
                      hi
                        ? localizeServiceCategory(category, lang)
                        : catalog?.serviceCategories.find((item) => item.value === category)?.label ??
                          SERVICE_CATEGORY_LABELS[category as keyof typeof SERVICE_CATEGORY_LABELS] ??
                          category
                    }
                  >
                    {list.map((service) => (
                      <option key={service.id} value={service.id}>
                        {localizeServiceName(service.name, service.slug, lang)}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </Select>
            )}
          </Field>

          <Field label={L("City", "शहर")} required error={fieldErrors.city?.[0]}>
            {(control) => (
              <Select
                {...control}
                value={form.city}
                onChange={(event) => setForm((current) => ({ ...current, city: event.target.value }))}
                disabled={catalogLoading && !catalog}
              >
                <option value="">
                  {catalogLoading && !catalog
                    ? L("Loading cities…", "शहर लोड हो रहे हैं…")
                    : L("Choose a city", "एक शहर चुनें")}
                </option>
                {cityOptions.map((city) => (
                  <option key={city} value={city}>
                    {localizeCity(city, lang)}
                  </option>
                ))}
              </Select>
            )}
          </Field>

          <Field
            label={L("Room category", "कमरे की श्रेणी")}
            hint={L(
              "CGHS base rates correspond to Semi-Private Ward (-5% General Ward, +5% Private Ward on inpatient packages).",
              "CGHS आधार दरें सेमी-प्राइवेट वार्ड के लिए हैं (भर्ती पैकेज पर जनरल वार्ड -5%, प्राइवेट वार्ड +5%)।",
            )}
          >
            {(control) => (
              <Select
                {...control}
                value={form.roomCategory}
                onChange={(event) => setForm((current) => ({ ...current, roomCategory: event.target.value }))}
              >
                <option value="">{L("Standard / Semi-Private base", "मानक / सेमी-प्राइवेट आधार")}</option>
                {(catalog?.roomCategories ?? []).map((option) => (
                  <option key={option.value} value={option.value}>
                    {hi ? localizeRoomCategory(option.value, lang) : option.label}
                  </option>
                ))}
              </Select>
            )}
          </Field>

          <Field
            label={L("Provider type", "अस्पताल का प्रकार")}
            hint={L(
              "Filters synthetic sample quotes below. Official public reference stays visible for all choices.",
              "यह नीचे दिए गए नमूना कोट्स को फ़िल्टर करता है। सरकारी संदर्भ दरें सभी विकल्पों के लिए दिखती हैं।",
            )}
          >
            {(control) => (
              <Select
                {...control}
                value={form.providerType}
                onChange={(event) => setForm((current) => ({ ...current, providerType: event.target.value }))}
              >
                <option value="">{L("Any provider type", "सभी प्रकार")}</option>
                {(catalog?.providerTypes ?? []).map((option) => (
                  <option key={option.value} value={option.value}>
                    {hi ? localizeProviderType(option.value, lang) : option.label}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        </div>

        {Object.keys(fieldErrors).length > 0 ? (
          <p role="alert" className="text-sm font-medium text-destructive">
            {L("Please fix the highlighted fields and try again.", "कृपया चिह्नित फ़ील्ड ठीक करें और पुनः प्रयास करें।")}
          </p>
        ) : null}

          <div className="space-y-3">
            <Button type="submit" loading={loading} className="w-full">
              {loading ? null : <Calculator aria-hidden="true" />}
              {L("Calculate indicative cost", "अनुमानित खर्च निकालें")}
            </Button>
            <p className="text-xs leading-relaxed text-muted-foreground">
              {hi
                ? `सभी समर्थित शहरों में ${estimatorServices.length} सत्यापित मुख्य सेवाओं को कवर करता है।`
                : `Covers ${estimatorServices.length} verified core services across all supported cities.`}
            </p>
          </div>
        </form>

        <div className="min-w-0 space-y-6">

      {restrictIds.length > 0 ? (
        <Callout tone="info" title={L("Showing one provider from the directory", "निर्देशिका से एक अस्पताल दिखाया जा रहा है")}>
          <p>
            {hi
              ? `नीचे दिए गए नमूना कोट्स केवल आपके द्वारा खोले गए अस्पताल तक सीमित हैं। सरकारी संदर्भ दरें पूरे ${localizeCity(submittedForm?.city || form.city, lang) || "शहर"} के टियर को दर्शाती हैं।`
              : `Synthetic sample quotes below are limited to the provider you opened. Public reference figures still reflect the full ${submittedForm?.city || form.city || "city"} tier schedule.`}
          </p>
          <Button variant="outline" size="sm" className="mt-1 self-start" onClick={compareAll}>
            <RefreshCw aria-hidden="true" />
            {L("Compare all providers", "सभी अस्पतालों की तुलना करें")}
          </Button>
        </Callout>
      ) : null}

      {loading ? (
        <LoadingState
          label={L(
            "Calculating official reference and itemised breakdown…",
            "सरकारी संदर्भ दरें और आइटम-वार विवरण निकाला जा रहा है…",
          )}
        />
      ) : null}

      {!loading && error ? (
        <Callout tone="error" title={L("Could not calculate an estimate", "अनुमान की गणना नहीं हो सकी")}>
          <p>{error}</p>
          {submittedForm ? (
            <Button
              variant="outline"
              size="sm"
              className="mt-1 self-start"
              onClick={() => void runEstimate(submittedForm, restrictIds)}
            >
              {L("Try again", "पुनः प्रयास करें")}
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
  const { lang, L } = useLanguage();
  const hi = lang === "hi";
  const [openOption, setOpenOption] = useState<string | null>(null);
  const { publicReference, privateAssumption, cityTier } = result;
  const summary = result.citySummary;
  const localizedServiceTitle = localizeServiceName(result.service.name, result.service.slug, lang);
  const localizedCityName = localizeCity(result.city, lang);
  const localizedTier = localizeTierLabel(cityTier.tierLabel, lang);
  const unverifiedLabel = L("UNVERIFIED", "असत्यापित");
  const sampleQuoteLabel = L(SYNTHETIC_SAMPLE_QUOTE_LABEL, "सिंथेटिक नमूना कोट");

  return (
    <div className="space-y-6">
      {/* Header + Public Reference + Assumed Private Estimate */}
      <section className="surface-card space-y-6 p-5 sm:p-6" aria-labelledby="estimate-summary-heading">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1.5">
            <h2 id="estimate-summary-heading" className="text-2xl font-semibold">
              {hi
                ? `${localizedCityName} में ${localizedServiceTitle}`
                : `${result.service.name} in ${result.city}`}
            </h2>
            <p className="max-w-2xl text-sm leading-relaxed text-ink-soft">
              {localizeServiceDesc(result.service.description, result.service.slug, lang)}
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <Badge tone={cityTier.tier === "UNVERIFIED" ? "amber" : "teal"}>
              <ShieldCheck aria-hidden="true" />
              {localizedTier}
            </Badge>
            <Badge tone="outline">
              {hi
                ? localizeServiceCategory(result.service.category, lang)
                : SERVICE_CATEGORY_LABELS[result.service.category as keyof typeof SERVICE_CATEGORY_LABELS] ??
                  result.service.category}
            </Badge>
            {result.roomCategory ? (
              <Badge tone="neutral">
                {hi
                  ? localizeRoomCategory(result.roomCategory, lang)
                  : ROOM_CATEGORY_LABELS[result.roomCategory as keyof typeof ROOM_CATEGORY_LABELS] ??
                    result.roomCategory}
              </Badge>
            ) : null}
            {result.providerType ? (
              <Badge tone="neutral">{localizeProviderType(result.providerType, lang)}</Badge>
            ) : null}
          </div>
        </div>

        {/* Section 1: Public Reference (PM-JAY HBP 2022 / CGHS 2025) */}
        <div className="space-y-4 rounded-xl border border-primary/25 bg-sage/45 p-4 sm:p-5">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-lg font-semibold text-foreground">
                {L(publicReference.label, "सरकारी संदर्भ दर (PM-JAY / CGHS)")}
              </h3>
              <p className="text-xs text-ink-soft">
                {hi
                  ? `${localizeCity(cityTier.city, lang)} (${localizedTier}, ${cityTier.classificationRef}) के लिए आधिकारिक दर सूची।`
                  : `Official rate card for ${cityTier.city} (${cityTier.tierLabel}, ${cityTier.classificationRef}).`}
              </p>
            </div>
            <Badge tone={publicReference.verificationStatus === "UNVERIFIED" ? "amber" : "green"}>
              {publicReference.verificationStatus === "UNVERIFIED"
                ? unverifiedLabel
                : publicReference.verificationStatus === "verified"
                  ? L("Verified PM-JAY + CGHS", "सत्यापित PM-JAY + CGHS")
                  : L("Verified CGHS 2025", "सत्यापित CGHS 2025")}
            </Badge>
          </div>

          <dl className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-lg border border-border bg-card p-3.5">
              <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                PM-JAY HBP 2022 ({localizedTier})
              </dt>
              <dd className="tabular mt-1 text-xl font-semibold text-foreground">
                {publicReference.pmjayPackageTotalInr !== null
                  ? formatInr(publicReference.pmjayPackageTotalInr)
                  : unverifiedLabel}
              </dd>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {publicReference.pmjay ? (
                  <>
                    {L("Code", "कोड")} <strong>{publicReference.pmjay.procedureCode}</strong> · T1{" "}
                    {publicReference.pmjay.tier1RateInr !== null
                      ? formatInr(publicReference.pmjay.tier1RateInr)
                      : unverifiedLabel}{" "}
                    / T2{" "}
                    {publicReference.pmjay.tier2RateInr !== null
                      ? formatInr(publicReference.pmjay.tier2RateInr)
                      : unverifiedLabel}{" "}
                    / T3{" "}
                    {publicReference.pmjay.tier3RateInr !== null
                      ? formatInr(publicReference.pmjay.tier3RateInr)
                      : unverifiedLabel}
                  </>
                ) : (
                  L(
                    "Standalone OPD rate not listed in inpatient HBP 2022",
                    "भर्ती HBP 2022 सूची में अलग ओपीडी दर दर्ज नहीं है",
                  )
                )}
              </p>
            </div>

            <div className="rounded-lg border border-border bg-card p-3.5">
              <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {L("CGHS 2025 Itemised (Non-NABH)", "CGHS 2025 आइटम-वार (नॉन-NABH)")}
              </dt>
              <dd className="tabular mt-1 text-xl font-semibold text-foreground">
                {publicReference.totalNonNabhInr !== null
                  ? formatInr(publicReference.totalNonNabhInr)
                  : unverifiedLabel}
              </dd>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {publicReference.cghs
                  ? hi
                    ? `मुख्य कोड ${publicReference.cghs.procedureCode} (${formatInr(publicReference.cghs.appliedNonNabhInr)} मुख्य + घटक)`
                    : `Main code ${publicReference.cghs.procedureCode} (${formatInr(publicReference.cghs.appliedNonNabhInr)} main + components)`
                  : L("Not listed in CGHS rate table", "CGHS दर सूची में दर्ज नहीं")}
              </p>
            </div>

            <div className="rounded-lg border border-primary/30 bg-card p-3.5">
              <dt className="text-xs font-semibold uppercase tracking-wide text-primary">
                {L("CGHS 2025 Itemised (NABH)", "CGHS 2025 आइटम-वार (NABH)")}
              </dt>
              <dd className="tabular mt-1 text-xl font-semibold text-foreground">
                {publicReference.totalNabhInr !== null
                  ? formatInr(publicReference.totalNabhInr)
                  : unverifiedLabel}
              </dd>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {publicReference.cghs
                  ? hi
                    ? `मुख्य कोड ${publicReference.cghs.procedureCode} (${formatInr(publicReference.cghs.appliedNabhInr)} मुख्य + घटक)`
                    : `Main code ${publicReference.cghs.procedureCode} (${formatInr(publicReference.cghs.appliedNabhInr)} main + components)`
                  : L("Not listed in CGHS rate table", "CGHS दर सूची में दर्ज नहीं")}
              </p>
            </div>
          </dl>

          {publicReference.roomAdjustmentNote ? (
            <p className="text-xs text-ink-soft">{publicReference.roomAdjustmentNote}</p>
          ) : null}

          {publicReference.pmjay?.implantNote ? (
            <p className="text-xs font-medium text-ink-soft">
              {L("Implant / hardware note:", "इम्प्लांट / हार्डवेयर नोट:")} {publicReference.pmjay.implantNote}
            </p>
          ) : null}

          {/* Itemised Official Breakdown Table */}
          <div
            className="overflow-x-auto rounded-xl border border-border bg-card"
            role="region"
            aria-label={hi ? `आइटम-वार सरकारी संदर्भ तालिका` : `Itemised ${publicReference.label} table`}
            tabIndex={0}
          >
            <table className="w-full min-w-[660px] border-collapse text-left text-sm">
              <caption className="sr-only">
                {hi
                  ? `${localizedCityName} में ${localizedServiceTitle} की आइटम-वार सरकारी संदर्भ दरें`
                  : `Itemised ${publicReference.label} rates for ${result.service.name} in ${result.city}`}
              </caption>
              <thead className="bg-muted text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th scope="col" className="px-4 py-2.5 font-semibold">{L("Item & official code", "मद और आधिकारिक कोड")}</th>
                  <th scope="col" className="px-4 py-2.5 font-semibold">{L("Qty", "मात्रा")}</th>
                  <th scope="col" className="px-4 py-2.5 font-semibold">PM-JAY HBP 2022</th>
                  <th scope="col" className="px-4 py-2.5 font-semibold">{L("CGHS Non-NABH", "CGHS नॉन-NABH")}</th>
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
                        {localizeServiceName(item.serviceName, undefined, lang)}
                        {item.isMainProcedure ? (
                          <Badge tone="teal" size="sm" className="ml-2 align-middle">
                            {L("Main", "मुख्य")}
                          </Badge>
                        ) : null}
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {item.cghsCode ? `CGHS [${item.cghsCode}]` : `CGHS ${unverifiedLabel}`}
                        {" · "}
                        {item.pmjayCode ? `PM-JAY [${item.pmjayCode}]` : `PM-JAY ${unverifiedLabel}`}
                      </p>
                      {item.note ? <p className="mt-0.5 text-xs text-muted-foreground">{item.note}</p> : null}
                    </td>
                    <td className="tabular px-4 py-3 align-top text-foreground">{item.quantity}</td>
                    <td className="tabular px-4 py-3 align-top text-foreground">
                      {item.pmjayTierRateInr !== null ? (
                        formatInr(item.pmjayTierRateInr)
                      ) : (
                        <Badge tone="amber" size="sm">{unverifiedLabel}</Badge>
                      )}
                    </td>
                    <td className="tabular px-4 py-3 align-top text-foreground">
                      {item.appliedTotalNonNabhInr !== null ? (
                        formatInr(item.appliedTotalNonNabhInr)
                      ) : (
                        <Badge tone="amber" size="sm">{unverifiedLabel}</Badge>
                      )}
                    </td>
                    <td className="tabular px-4 py-3 align-top font-semibold text-foreground">
                      {item.appliedTotalNabhInr !== null ? (
                        formatInr(item.appliedTotalNabhInr)
                      ) : (
                        <Badge tone="amber" size="sm">{unverifiedLabel}</Badge>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-muted/70 font-semibold text-foreground">
                  <td className="px-4 py-3" colSpan={2}>
                    {hi
                      ? `आइटम-वार सरकारी संदर्भ कुल (${localizedTier})`
                      : `Itemised public reference total (${cityTier.tierLabel})`}
                  </td>
                  <td className="tabular px-4 py-3">
                    {publicReference.pmjayPackageTotalInr !== null
                      ? formatInr(publicReference.pmjayPackageTotalInr)
                      : unverifiedLabel}
                  </td>
                  <td className="tabular px-4 py-3">
                    {publicReference.totalNonNabhInr !== null
                      ? formatInr(publicReference.totalNonNabhInr)
                      : unverifiedLabel}
                  </td>
                  <td className="tabular px-4 py-3">
                    {publicReference.totalNabhInr !== null
                      ? formatInr(publicReference.totalNabhInr)
                      : unverifiedLabel}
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
                {src.name} ({L("retrieved", "प्राप्त")} {src.retrievedAt})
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
                {L(privateAssumption.label, "अनुमानित निजी अस्पताल खर्च सीमा")}
              </h3>
              <Badge tone="amber" size="sm">
                {hi
                  ? `केवल अनुमान · ${privateAssumption.assumedMultiplier}x`
                  : `Assumption only · ${privateAssumption.assumedMultiplier}x`}
              </Badge>
            </div>
            <p className="tabular mt-2 text-2xl font-semibold text-foreground">
              {privateAssumption.estimatedMinInr !== null && privateAssumption.estimatedMaxInr !== null
                ? formatInrRange(privateAssumption.estimatedMinInr, privateAssumption.estimatedMaxInr)
                : unverifiedLabel}
            </p>
            <p className="mt-1 text-xs text-ink-soft">
              {hi ? (
                <>
                  मध्यमान {formatInr(privateAssumption.estimatedMidInr)} ({privateAssumption.minMultiplier}x–
                  {privateAssumption.maxMultiplier}x · आधार {formatInr(privateAssumption.basisAmountInr)} पर{" "}
                  <code>{privateAssumption.assumedMultiplierConstantName}</code> = {privateAssumption.assumedMultiplier}x)
                </>
              ) : (
                <>
                  Midpoint {formatInr(privateAssumption.estimatedMidInr)} ({privateAssumption.minMultiplier}x–
                  {privateAssumption.maxMultiplier}x around{" "}
                  <code>{privateAssumption.assumedMultiplierConstantName}</code> ={" "}
                  {privateAssumption.assumedMultiplier}x over {privateAssumption.basisLabel} of{" "}
                  {formatInr(privateAssumption.basisAmountInr)}).
                </>
              )}
            </p>
            <p className="mt-2 text-xs text-muted-foreground">
              {L(
                privateAssumption.disclaimer,
                "यह निजी अस्पताल के लिए केवल एक सांकेतिक गुणक अनुमान है — वास्तविक कोट अस्पताल और डॉक्टर के अनुसार बदलता है।",
              )}
            </p>
          </div>

          <div className="rounded-xl border border-border bg-muted/45 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-1.5 font-sans text-base font-semibold text-foreground">
                <TrendingUp className="size-4 text-primary" aria-hidden="true" />
                {L("ML statistical range (supplementary)", "ML सांख्यिकीय सीमा (सहायक)")}
              </h3>
              <Badge tone="neutral" size="sm">
                {mlRange
                  ? hi
                    ? `${mlRange.sampleCount} नमूने`
                    : `${mlRange.sampleCount} samples`
                  : L("Calculating…", "गणना जारी…")}
              </Badge>
            </div>
            {mlRange && mlRange.sampleCount > 0 ? (
              <>
                <p className="tabular mt-2 text-2xl font-semibold text-foreground">
                  {formatInrRange(mlRange.p25Inr, mlRange.p75Inr)}
                </p>
                <p className="mt-1 text-xs text-ink-soft">
                  {hi
                    ? `P50 माध्यिका ${formatInr(mlRange.p50Inr)} · मॉडल ${mlRange.modelVersion} (${localizeConfidence(mlRange.confidence, lang)})। यह आधिकारिक सरकारी संदर्भ का विकल्प नहीं है।`
                    : `P50 median ${formatInr(mlRange.p50Inr)} · model ${mlRange.modelVersion} (${mlRange.confidence} sample). Adds a statistical quantile band without replacing the official public reference.`}
                </p>
              </>
            ) : (
              <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                {mlRange
                  ? L(
                      "No seeded or community tariff samples yet for this procedure in ML training pool. The verified Public reference above remains the primary benchmark.",
                      "इस प्रक्रिया के लिए अभी सांख्यिकीय डेटा नमूने उपलब्ध नहीं हैं। ऊपर दी गई सत्यापित सरकारी संदर्भ दर ही मुख्य आधार है।",
                    )
                  : L("Loading supplementary statistical range…", "सहायक सांख्यिकीय सीमा लोड हो रही है…")}
              </p>
            )}
          </div>
        </div>

        <p className="text-xs text-muted-foreground">
          {hi ? `तैयार किया गया: ${formatDateTime(result.generatedAt)}।` : `Generated ${formatDateTime(result.generatedAt)}.`}
        </p>
      </section>

      {/* Section 3: Synthetic Sample Quotes from Seeded Hospitals */}
      <section className="space-y-4" aria-label={L("Synthetic sample quotes by provider", "अस्पताल के अनुसार सिंथेटिक नमूना कोट्स")}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <SectionHeading
            title={L("Provider breakdown · Synthetic sample quote", "अस्पताल विवरण · सिंथेटिक नमूना कोट")}
            description={L(
              "Existing seeded demo listings in this city. Medilo never fabricates new hospitals or real provider quotes.",
              "इस शहर में मौजूद डेमो अस्पताल सूचियां। Medilo कभी भी नकली अस्पताल या फर्जी वास्तविक कोट नहीं बनाता।",
            )}
            className="max-w-3xl"
          />
          <Badge tone="amber">{sampleQuoteLabel}</Badge>
        </div>

        {result.options.length === 0 ? (
          <div className="surface-card space-y-3 p-5">
            <p className="text-sm font-medium text-foreground">
              {hi
                ? `${localizedCityName} में ${localizedServiceTitle} के लिए कोई सिंथेटिक नमूना कोट उपलब्ध नहीं है।`
                : `No ${SYNTHETIC_SAMPLE_QUOTE_LABEL.toLowerCase()} records in ${result.city} for ${result.service.name}${result.roomCategory || result.providerType ? " with current room/type filters" : ""}.`}
            </p>
            <p className="text-xs leading-relaxed text-ink-soft">
              {hi ? (
                <>
                  ऊपर दिया गया आपका आइटम-वार <strong>सरकारी संदर्भ दर</strong> और{" "}
                  <strong>अनुमानित निजी खर्च</strong> पूरी तरह तैयार है।
                </>
              ) : (
                <>
                  Your itemized <strong>{publicReference.label}</strong> and{" "}
                  <strong>{privateAssumption.label}</strong> above are complete and ready to use.
                </>
              )}
            </p>
            <div className="flex flex-wrap gap-2">
              {onResetOptional ? (
                <Button variant="outline" size="sm" onClick={onResetOptional}>
                  {L("Clear optional room/type filters", "वैकल्पिक कमरा/प्रकार फ़िल्टर हटाएं")}
                </Button>
              ) : null}
              {cities
                .filter((city) => city !== result.city)
                .slice(0, 4)
                .map((city) => (
                  <Button key={city} variant="ghost" size="sm" onClick={() => onTryCity(city)}>
                    {hi ? `${localizeCity(city, lang)} देखें` : `Try ${city}`}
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
                    {L("Synthetic quotes", "सिंथेटिक कोट्स")}
                  </dt>
                  <dd className="mt-1 tabular text-2xl font-semibold text-foreground">
                    {summary.providerCount}
                  </dd>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {L("seeded demo providers", "डेमो अस्पताल")}
                  </p>
                </div>
                <div className="rounded-xl bg-sage p-4">
                  <dt className="text-xs font-semibold uppercase tracking-wide text-primary">
                    {L("Lowest quote", "सबसे कम कोट")}
                  </dt>
                  <dd className="tabular mt-1 text-lg font-semibold leading-snug text-foreground">
                    {formatInrRange(summary.lowestMin, summary.lowestMax)}
                  </dd>
                  <p className="mt-0.5 text-xs text-muted-foreground">{sampleQuoteLabel}</p>
                </div>
                <div className="rounded-xl bg-muted p-4">
                  <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    {L("Median quote", "माध्यिका कोट")}
                  </dt>
                  <dd className="tabular mt-1 text-lg font-semibold leading-snug text-foreground">
                    {formatInrRange(summary.medianMin, summary.medianMax)}
                  </dd>
                  <p className="mt-0.5 text-xs text-muted-foreground">{sampleQuoteLabel}</p>
                </div>
                <div className="rounded-xl bg-muted p-4">
                  <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    {L("Highest quote", "सबसे अधिक कोट")}
                  </dt>
                  <dd className="tabular mt-1 text-lg font-semibold leading-snug text-foreground">
                    {formatInrRange(summary.highestMin, summary.highestMax)}
                  </dd>
                  <p className="mt-0.5 text-xs text-muted-foreground">{sampleQuoteLabel}</p>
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
                      {L("Midpoint", "मध्यमान")} {formatInr(row.totalMidpoint)} ·{" "}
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
                        {localizeConfidence(row.confidence, lang)}
                      </span>
                    </p>
                  </div>
                </li>
              ))}
            </ol>

            <details className="surface-card group p-5 text-sm">
              <summary className="flex cursor-pointer items-center gap-2 font-medium text-foreground">
                <ShieldQuestion className="size-4 text-primary" aria-hidden="true" />
                {L("How confidence levels work", "भरोसा स्तर कैसे तय होता है")}
              </summary>
              <ul className="mt-3 space-y-2 text-ink-soft">
                <li>
                  <Badge tone="green" size="sm">{L("High", "उच्च")}</Badge>{" "}
                  {L(
                    "The base price record is high confidence, every care component has a price, and the base record was updated within the last year.",
                    "आधार मूल्य रिकॉर्ड उच्च भरोसे वाला है, हर घटक की कीमत दर्ज है और रिकॉर्ड पिछले एक वर्ष के भीतर अपडेट हुआ है।",
                  )}
                </li>
                <li>
                  <Badge tone="amber" size="sm">{L("Medium", "मध्यम")}</Badge>{" "}
                  {L(
                    "One of those signals is weaker — for example a component is missing or the record is over a year old.",
                    "इनमें से कोई एक संकेत कमजोर है — जैसे कोई घटक अनुपलब्ध है या रिकॉर्ड एक वर्ष से पुराना है।",
                  )}
                </li>
                <li>
                  <Badge tone="red" size="sm">{L("Low", "कम")}</Badge>{" "}
                  {L(
                    "Several signals are weak; treat the range as a rough placeholder and confirm with the provider.",
                    "कई संकेत कमजोर हैं; इस सीमा को केवल मोटे अनुमान के तौर पर लें और अस्पताल से पुष्टि करें।",
                  )}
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
      <section className="grid gap-5 lg:grid-cols-2" aria-label={L("Assumptions and disclaimer", "मान्यताएं और अस्वीकरण")}>
        <div className="surface-card space-y-3 p-5 sm:p-6">
          <h2 className="flex items-center gap-2 font-sans text-base font-semibold">
            <Info className="size-4 text-primary" aria-hidden="true" />
            {L("Assumptions behind this estimate", "इस अनुमान के पीछे की मान्यताएं")}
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
          <MedicalDisclaimer>{hi ? undefined : result.disclaimer}</MedicalDisclaimer>
          {onCompareAll ? (
            <Button variant="outline" onClick={onCompareAll} className="w-full sm:w-auto">
              <RefreshCw aria-hidden="true" />
              {hi
                ? `${localizedCityName} के सभी अस्पतालों की तुलना करें`
                : `Compare all providers in ${result.city}`}
            </Button>
          ) : null}
          {cities.filter((city) => city !== result.city).length > 0 ? (
            <div className="surface-card p-5">
              <h2 className="font-sans text-base font-semibold">
                {L("Compare another city tier or market", "किसी अन्य शहर की तुलना करें")}
              </h2>
              <p className="mt-1 text-sm text-ink-soft">
                {L(
                  "Official reference tariffs update immediately for every supported city.",
                  "हर समर्थित शहर के लिए सरकारी संदर्भ दरें तुरंत अपडेट हो जाती हैं।",
                )}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {cities
                  .filter((city) => city !== result.city)
                  .map((city) => (
                    <Button key={city} variant="ghost" size="sm" onClick={() => onTryCity(city)}>
                      {localizeCity(city, lang)}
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
  const { lang, L } = useLanguage();
  const hi = lang === "hi";
  const headingId = `option-${option.providerId}-heading`;
  const detailsId = `option-${option.providerId}-details`;
  const pricedCount = option.items.filter((item) => item.available).length;
  const sampleLabel = L(option.quoteLabel || SYNTHETIC_SAMPLE_QUOTE_LABEL, "सिंथेटिक नमूना कोट");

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
                  {L("Recommended balance", "संतुलित विकल्प")}
                </Badge>
              ) : (
                <Badge tone="outline">{hi ? `विकल्प ${index + 1}` : `Option ${index + 1}`}</Badge>
              )}
              <Badge tone={CONFIDENCE_TONE[option.confidence]}>
                {localizeConfidence(option.confidence, lang)}
              </Badge>
              <Badge tone="amber">{sampleLabel}</Badge>
              {option.verified && !option.isDemo ? (
                <Badge tone="green">
                  <BadgeCheck aria-hidden="true" />
                  {L("Verified listing", "सत्यापित सूची")}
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
              {sampleLabel}
            </p>
            <p className="tabular mt-0.5 text-2xl font-semibold text-foreground sm:text-3xl">
              {formatInr(option.totalMin)} <span className="text-muted-foreground">–</span>{" "}
              {formatInr(option.totalMax)}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {L("Midpoint", "मध्यमान")} {formatInr(option.totalMidpoint)} · {option.audit}
            </p>
          </div>
        </div>

        {option.missingComponents.length > 0 ? (
          <Callout
            tone="warning"
            title={
              hi
                ? `${option.missingComponents.length} घटक की कीमत यहाँ दर्ज नहीं है`
                : `${option.missingComponents.length} component${option.missingComponents.length === 1 ? " is" : "s are"} not priced here`
            }
            role="note"
          >
            <p>
              {hi ? (
                <>
                  कुल राशि से बाहर: <strong>{option.missingComponents.join(", ")}</strong>। अधूरे मदों से
                  भरोसा स्तर कम होता है — अस्पताल से पूछें कि इनका अलग से कितना खर्च होगा।
                </>
              ) : (
                <>
                  Excluded from the total: <strong>{option.missingComponents.join(", ")}</strong>. Missing items
                  lower the confidence — ask the provider what they would add to the bill.
                </>
              )}
            </p>
          </Callout>
        ) : (
          <p className="inline-flex items-center gap-1.5 text-sm text-success">
            <CheckCircle2 className="size-4" aria-hidden="true" />
            {L(
              "All care components for this treatment have a price range.",
              "इस इलाज के सभी देखभाल घटकों की अनुमानित कीमत उपलब्ध है।",
            )}
          </p>
        )}

        {/* Itemised table */}
        <div
          className="overflow-x-auto rounded-xl border border-border"
          role="region"
          aria-label={hi ? `${option.providerName} का आइटम-वार विवरण` : `Itemised breakdown for ${option.providerName}`}
          tabIndex={0}
        >
          <table className="w-full min-w-[620px] border-collapse text-left text-sm">
            <caption className="sr-only">
              {hi ? `${option.providerName} की आइटम-वार नमूना दरें` : `Itemised synthetic sample prices for ${option.providerName}`}
            </caption>
            <thead className="bg-muted text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th scope="col" className="px-4 py-2.5 font-semibold">{L("Component", "घटक")}</th>
                <th scope="col" className="px-4 py-2.5 font-semibold">{L("Qty", "मात्रा")}</th>
                <th scope="col" className="px-4 py-2.5 font-semibold">{L("Synthetic sample range", "सिंथेटिक नमूना सीमा")}</th>
                <th scope="col" className="px-4 py-2.5 font-semibold">{L("Source & freshness", "स्रोत और अपडेट")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {option.items.map((item, itemIndex) => (
                <tr key={`${item.serviceId}-${itemIndex}`} className={!item.available ? "bg-accent/40" : undefined}>
                  <td className="px-4 py-3 align-top">
                    <p className="font-medium text-foreground">
                      {localizeServiceName(item.serviceName, undefined, lang)}
                      {itemIndex === 0 ? (
                        <Badge tone="teal" size="sm" className="ml-2 align-middle">
                          {L("Main", "मुख्य")}
                        </Badge>
                      ) : null}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {hi
                        ? localizeServiceCategory(item.category, lang)
                        : SERVICE_CATEGORY_LABELS[item.category as keyof typeof SERVICE_CATEGORY_LABELS] ?? item.category}
                      {item.roomCategory
                        ? ` · ${hi ? localizeRoomCategory(item.roomCategory, lang) : ROOM_CATEGORY_LABELS[item.roomCategory as keyof typeof ROOM_CATEGORY_LABELS] ?? item.roomCategory}`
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
                            {formatInr(item.minPrice / item.quantity)}–{formatInr(item.maxPrice / item.quantity)}{" "}
                            {L("each", "प्रति इकाई")}
                          </p>
                        ) : null}
                      </>
                    ) : (
                      <Badge tone="amber" size="sm">
                        <CircleAlert aria-hidden="true" />
                        {L("Not priced", "कीमत दर्ज नहीं")}
                      </Badge>
                    )}
                  </td>
                  <td className="px-4 py-3 align-top text-xs text-muted-foreground">
                    {item.source ? (
                      <>
                        <p className="font-medium text-ink-soft">
                          {item.source.name}
                          {item.source.isDemo ? L(" (synthetic)", " (सिंथेटिक)") : ""}
                        </p>
                        <p className="mt-0.5">
                          {item.lastUpdatedAt
                            ? localizeFreshness(freshnessLabel(item.lastUpdatedAt), lang)
                            : L("No update date", "कोई अपडेट तिथि नहीं")}{" "}
                          ·{" "}
                          {item.confidence
                            ? localizeConfidence(item.confidence, lang)
                            : L("unpriced", "कीमत नहीं")}
                        </p>
                      </>
                    ) : (
                      <span>{L("No price record for this component", "इस घटक के लिए मूल्य रिकॉर्ड नहीं")}</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-muted/60 font-semibold text-foreground">
                <td className="px-4 py-3" colSpan={2}>
                  {hi
                    ? `${option.items.length} में से ${pricedCount} मदों का कुल`
                    : `Total for ${pricedCount} of ${option.items.length} item${option.items.length === 1 ? "" : "s"}`}
                </td>
                <td className="tabular px-4 py-3" colSpan={2}>
                  {formatInrRange(option.totalMin, option.totalMax)}
                  {option.missingComponents.length > 0 ? (
                    <span className="ml-2 text-xs font-normal text-warning">
                      {L("excludes unpriced components", "अनुपलब्ध घटक शामिल नहीं")}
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
              {L("View provider details", "अस्पताल का विवरण देखें")}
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
              {expanded
                ? L("Hide confidence & sources", "भरोसा और स्रोत छुपाएं")
                : L("Why this estimate? Confidence & sources", "यह अनुमान क्यों? भरोसा और स्रोत")}
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            {hi
              ? `${option.sourceNames.length} स्रोत · डेटा रिफ्रेश ${formatDate(option.lastUpdatedAt)}`
              : `${option.sourceNames.length} source${option.sourceNames.length === 1 ? "" : "s"} · data refreshed ${formatDate(option.lastUpdatedAt)}`}
          </p>
        </div>

        <div id={detailsId} hidden={!expanded} className="grid gap-4 rounded-xl bg-muted/60 p-4 lg:grid-cols-2">
          <div>
            <h4 className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
              <Info className="size-4 text-primary" aria-hidden="true" />
              {L("Confidence factors", "भरोसा स्तर के आधार")}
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
              {L("Sources & freshness", "स्रोत और अपडेट स्थिति")}
            </h4>
            <p className="mt-2 text-xs text-muted-foreground">
              {hi
                ? `मूल्य रिकॉर्ड अपडेट ${formatDate(option.lastUpdatedAt)} (${localizeFreshness(freshnessLabel(option.lastUpdatedAt), lang)})। नवीनतम स्रोत तिथि ${formatDate(option.latestSourceVerifiedAt)}।`
                : `Price record updated ${formatDate(option.lastUpdatedAt)} (${freshnessLabel(option.lastUpdatedAt)}). Latest source date ${formatDate(option.latestSourceVerifiedAt)}.`}
            </p>
            <ul className="mt-2 space-y-2 text-sm">
              {option.sources.map((source) => (
                <li key={source.id} className="rounded-lg border border-border bg-card px-3 py-2">
                  <p className="flex flex-wrap items-center gap-1.5 font-medium text-foreground">
                    {source.name}
                    {source.isDemo ? (
                      <Badge tone="amber" size="sm">
                        {sampleLabel}
                      </Badge>
                    ) : null}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {source.publisher} · {hi ? localizeSourceType(source.type, lang) : SOURCE_TYPE_LABELS[source.type] ?? source.type} ·{" "}
                    {source.isDemo ? L("synthetic record date", "सिंथेटिक रिकॉर्ड तिथि") : L("verified", "सत्यापित")}{" "}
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
