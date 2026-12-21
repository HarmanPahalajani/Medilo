"use client";

import { Pencil, Plus, RotateCcw } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import type {
  AdminPricingRecord,
  AdminProvider,
  PaginationMeta,
  PriceConfidence,
  RoomCategory,
} from "@medilo/shared";
import {
  PRICE_CONFIDENCES,
  PRICE_CONFIDENCE_LABELS,
  ROOM_CATEGORIES,
  ROOM_CATEGORY_LABELS,
} from "@medilo/shared";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/field";
import { LoadingState } from "@/components/ui/primitives";
import { api, errorMessage, fieldErrorMap, isAbortError } from "@/lib/api";
import { formatDate, formatInrRange } from "@/lib/format";
import { useLanguage } from "@/lib/language-context";
import {
  localizeCity,
  localizeConfidence,
  localizeRoomCategory,
  localizeServiceName,
} from "@/lib/localize-data";
import { useCatalog } from "@/lib/use-catalog";
import {
  AdminEditor,
  AdminErrorCallout,
  BoolBadge,
  FormActions,
  Notice,
  Pagination,
  TableRegion,
} from "./admin-shared";

const PAGE_SIZE = 10;

async function fetchAllProviders(): Promise<AdminProvider[]> {
  const all: AdminProvider[] = [];
  let page = 1;
  for (;;) {
    const result = await api.get<AdminProvider[]>("/admin/providers", { page, pageSize: 50 });
    all.push(...result.data);
    const totalPages = result.meta?.totalPages ?? 1;
    if (page >= totalPages || page >= 10) break;
    page += 1;
  }
  return all;
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

const CONFIDENCE_TONE: Record<PriceConfidence, "green" | "amber" | "red"> = {
  high: "green",
  medium: "amber",
  low: "red",
};

type EditorState = { mode: "create" } | { mode: "edit"; record: AdminPricingRecord } | null;

export function PricingPanel() {
  const { L, lang } = useLanguage();
  const { catalog, loading: catalogLoading, error: catalogError, reload: reloadCatalog } = useCatalog();

  const [providers, setProviders] = useState<AdminProvider[]>([]);
  const [providersError, setProvidersError] = useState<string | null>(null);
  const [providersNonce, setProvidersNonce] = useState(0);

  const [filterProviderId, setFilterProviderId] = useState("");
  const [filterServiceId, setFilterServiceId] = useState("");
  const [filterActive, setFilterActive] = useState("all");
  const [page, setPage] = useState(1);

  const [items, setItems] = useState<AdminPricingRecord[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);

  const [editor, setEditor] = useState<EditorState>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setProvidersError(null);
    fetchAllProviders()
      .then((list) => {
        if (active) setProviders(list);
      })
      .catch((cause) => {
        if (active) setProvidersError(errorMessage(cause));
      });
    return () => {
      active = false;
    };
  }, [providersNonce]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    api
      .get<AdminPricingRecord[]>(
        "/admin/pricing",
        {
          providerId: filterProviderId || undefined,
          serviceId: filterServiceId || undefined,
          active: filterActive === "all" ? undefined : filterActive,
          page,
          pageSize: PAGE_SIZE,
        },
        controller.signal,
      )
      .then((result) => {
        setItems(result.data);
        setMeta(result.meta ?? null);
      })
      .catch((cause) => {
        if (isAbortError(cause)) return;
        setError(errorMessage(cause));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [filterProviderId, filterServiceId, filterActive, page, nonce]);

  const handleSaved = (message: string) => {
    setEditor(null);
    setNotice(message);
    setNonce((value) => value + 1);
  };

  const services = catalog?.services ?? [];
  const sources = catalog?.sources ?? [];
  const catalogReady = Boolean(catalog);

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_10rem_auto] lg:items-end">
        <Field label={L("Filter by provider", "अस्पताल के अनुसार छानें")}>
          {(control) => (
            <Select
              {...control}
              value={filterProviderId}
              onChange={(event) => {
                setFilterProviderId(event.target.value);
                setPage(1);
              }}
            >
              <option value="">{L("All providers", "सभी अस्पताल")}</option>
              {providers.map((provider) => (
                <option key={provider.id} value={provider.id}>
                  {provider.name} — {localizeCity(provider.city, lang)}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label={L("Filter by service", "सेवा के अनुसार छानें")}>
          {(control) => (
            <Select
              {...control}
              value={filterServiceId}
              onChange={(event) => {
                setFilterServiceId(event.target.value);
                setPage(1);
              }}
            >
              <option value="">{L("All services", "सभी सेवाएँ")}</option>
              {services.map((service) => (
                <option key={service.id} value={service.id}>
                  {localizeServiceName(service.name, service.slug, lang)}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label={L("Status", "स्थिति")}>
          {(control) => (
            <Select
              {...control}
              value={filterActive}
              onChange={(event) => {
                setFilterActive(event.target.value);
                setPage(1);
              }}
            >
              <option value="all">{L("All", "सभी")}</option>
              <option value="true">{L("Active only", "केवल सक्रिय")}</option>
              <option value="false">{L("Inactive only", "केवल निष्क्रिय")}</option>
            </Select>
          )}
        </Field>
        <Button
          className="w-full lg:w-auto"
          onClick={() => {
            setEditor({ mode: "create" });
            setNotice(null);
          }}
        >
          <Plus aria-hidden="true" />
          {L("Add price record", "दर रिकॉर्ड जोड़ें")}
        </Button>
      </div>

      {providersError ? (
        <Callout tone="warning" title={L("Provider list unavailable", "अस्पताल सूची उपलब्ध नहीं")}>
          <p>{providersError}</p>
          <Button variant="outline" size="sm" className="mt-1 self-start" onClick={() => setProvidersNonce((value) => value + 1)}>
            <RotateCcw aria-hidden="true" />
            {L("Try again", "पुनः प्रयास करें")}
          </Button>
        </Callout>
      ) : null}

      <Notice message={notice} />

      {editor?.mode === "create" ? (
        catalogError && !catalog ? (
          <Callout tone="warning" title={L("Cannot open the price editor yet", "दर संपादक अभी नहीं खुल सका")}>
            <p>{catalogError}</p>
            <Button variant="outline" size="sm" className="mt-1 self-start" onClick={reloadCatalog}>
              <RotateCcw aria-hidden="true" />
              {L("Try again", "पुनः प्रयास करें")}
            </Button>
          </Callout>
        ) : !catalogReady ? (
          <LoadingState label={L("Loading services and data sources…", "सेवाएँ और डेटा स्रोत लोड हो रहे हैं…")} />
        ) : (
          <PricingForm
            key="create"
            mode="create"
            providers={providers}
            services={services}
            sources={sources}
            initialProviderId={filterProviderId}
            initialServiceId={filterServiceId}
            onSaved={handleSaved}
            onCancel={() => setEditor(null)}
          />
        )
      ) : null}
      {editor?.mode === "edit" ? (
        !catalogReady ? (
          <LoadingState label={L("Loading services and data sources…", "सेवाएँ और डेटा स्रोत लोड हो रहे हैं…")} />
        ) : (
          <PricingForm
            key={editor.record.id}
            mode="edit"
            record={editor.record}
            providers={providers}
            services={services}
            sources={sources}
            onSaved={handleSaved}
            onCancel={() => setEditor(null)}
          />
        )
      ) : null}

      {error ? (
        <AdminErrorCallout
          title={L("Could not load price records", "दर रिकॉर्ड लोड नहीं हो सके")}
          message={error}
          onRetry={() => setNonce((value) => value + 1)}
        />
      ) : loading && items.length === 0 ? (
        <LoadingState label={L("Loading price records…", "दर रिकॉर्ड लोड हो रहे हैं…")} />
      ) : items.length === 0 ? (
        <div className="surface-card px-6 py-10 text-center text-sm text-muted-foreground">
          {L("No price records match these filters.", "इन फ़िल्टर से कोई दर रिकॉर्ड नहीं मिला।")}
        </div>
      ) : (
        <>
          <TableRegion label={L("Price records table", "दर रिकॉर्ड तालिका")}>
            <table className="w-full min-w-[1040px] border-collapse text-left text-sm">
              <thead className="bg-muted text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">{L("Provider", "अस्पताल")}</th>
                  <th scope="col" className="px-4 py-3 font-semibold">{L("Service", "सेवा")}</th>
                  <th scope="col" className="px-4 py-3 font-semibold">{L("Indicative range", "अनुमानित सीमा")}</th>
                  <th scope="col" className="px-4 py-3 font-semibold">{L("Confidence", "भरोसा")}</th>
                  <th scope="col" className="px-4 py-3 font-semibold">{L("Source & validity", "स्रोत व वैधता")}</th>
                  <th scope="col" className="px-4 py-3 font-semibold">{L("Flags", "स्थिति")}</th>
                  <th scope="col" className="px-4 py-3 text-right font-semibold">{L("Actions", "कार्रवाई")}</th>
                </tr>
              </thead>
              <tbody className={`divide-y divide-border ${loading ? "opacity-60" : ""}`} aria-busy={loading || undefined}>
                {items.map((record) => (
                  <tr key={record.id} className="align-top">
                    <td className="px-4 py-3">
                      <p className="font-medium text-foreground">{record.providerName}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-foreground">{localizeServiceName(record.serviceName, undefined, lang)}</p>
                      <Badge size="sm" tone="neutral" className="mt-1">
                        {record.roomCategory
                          ? localizeRoomCategory(record.roomCategory, lang) || ROOM_CATEGORY_LABELS[record.roomCategory]
                          : L("No room category", "कोई कमरा श्रेणी नहीं")}
                      </Badge>
                    </td>
                    <td className="tabular px-4 py-3 font-medium text-foreground">
                      {formatInrRange(record.minPrice, record.maxPrice)}
                    </td>
                    <td className="px-4 py-3">
                      <Badge size="sm" tone={CONFIDENCE_TONE[record.confidence]}>
                        {localizeConfidence(record.confidence, lang) || PRICE_CONFIDENCE_LABELS[record.confidence]}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-xs text-ink-soft">
                      <p className="font-medium text-foreground">{record.sourceName}</p>
                      <p className="mt-0.5 text-muted-foreground">
                        {formatDate(record.effectiveFrom)} –{" "}
                        {record.effectiveTo ? formatDate(record.effectiveTo) : L("open-ended", "खुली अवधि")}
                      </p>
                      <p className="text-muted-foreground">
                        {L("Updated", "अपडेट")} {formatDate(record.lastUpdatedAt)}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        <BoolBadge
                          value={record.active}
                          trueLabel={L("Active", "सक्रिय")}
                          falseLabel={L("Inactive", "निष्क्रिय")}
                          trueTone="green"
                          falseTone="red"
                        />
                        {record.isDemo ? (
                          <Badge size="sm" tone="amber">
                            {L("Demo", "डेमो")}
                          </Badge>
                        ) : null}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setEditor({ mode: "edit", record });
                          setNotice(null);
                        }}
                        aria-label={`${L("Edit", "संपादित करें")} ${record.serviceName} — ${record.providerName}`}
                      >
                        <Pencil aria-hidden="true" />
                        {L("Edit", "संपादित करें")}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableRegion>
          <Pagination meta={meta} onPage={setPage} disabled={loading} label={L("Price record pages", "दर रिकॉर्ड पृष्ठ")} />
        </>
      )}
    </div>
  );
}

interface PricingFormState {
  providerId: string;
  serviceId: string;
  roomCategory: "" | RoomCategory;
  minPrice: string;
  maxPrice: string;
  confidence: PriceConfidence;
  sourceId: string;
  effectiveFrom: string;
  effectiveTo: string;
  notes: string;
  active: boolean;
  isDemo: boolean;
}

function PricingForm({
  mode,
  record,
  providers,
  services,
  sources,
  initialProviderId = "",
  initialServiceId = "",
  onSaved,
  onCancel,
}: {
  mode: "create" | "edit";
  record?: AdminPricingRecord;
  providers: AdminProvider[];
  services: Array<{ id: string; name: string; slug?: string }>;
  sources: Array<{ id: string; name: string }>;
  initialProviderId?: string;
  initialServiceId?: string;
  onSaved: (message: string) => void;
  onCancel: () => void;
}) {
  const { L, lang } = useLanguage();
  const [form, setForm] = useState<PricingFormState>(() =>
    record
      ? {
          providerId: record.providerId,
          serviceId: record.serviceId,
          roomCategory: record.roomCategory ?? "",
          minPrice: String(record.minPrice),
          maxPrice: String(record.maxPrice),
          confidence: record.confidence,
          sourceId: record.sourceId,
          effectiveFrom: record.effectiveFrom.slice(0, 10),
          effectiveTo: record.effectiveTo ? record.effectiveTo.slice(0, 10) : "",
          notes: record.notes ?? "",
          active: record.active,
          isDemo: record.isDemo,
        }
      : {
          providerId: initialProviderId,
          serviceId: initialServiceId,
          roomCategory: "",
          minPrice: "",
          maxPrice: "",
          confidence: "medium",
          sourceId: sources[0]?.id ?? "",
          effectiveFrom: todayIso(),
          effectiveTo: "",
          notes: "",
          active: true,
          isDemo: false,
        },
  );
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const set = <K extends keyof PricingFormState>(key: K, value: PricingFormState[K]) => {
    setForm((previous) => ({ ...previous, [key]: value }));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);

    const nextErrors: Record<string, string[]> = {};
    if (mode === "create") {
      if (!form.providerId) nextErrors.providerId = [L("Choose a provider.", "अस्पताल चुनें।")];
      if (!form.serviceId) nextErrors.serviceId = [L("Choose a service.", "सेवा चुनें।")];
    }
    if (!form.sourceId) nextErrors.sourceId = [L("Choose a data source.", "डेटा स्रोत चुनें।")];
    const min = Number(form.minPrice);
    const max = Number(form.maxPrice);
    if (form.minPrice.trim() === "" || !Number.isFinite(min) || !Number.isInteger(min) || min < 0) {
      nextErrors.minPrice = [L("Enter a whole-rupee minimum of 0 or more.", "0 या अधिक का पूर्ण रुपये न्यूनतम मान दर्ज करें।")];
    }
    if (form.maxPrice.trim() === "" || !Number.isFinite(max) || !Number.isInteger(max) || max < 0) {
      nextErrors.maxPrice = [L("Enter a whole-rupee maximum of 0 or more.", "0 या अधिक का पूर्ण रुपये अधिकतम मान दर्ज करें।")];
    }
    if (!nextErrors.minPrice && !nextErrors.maxPrice && max < min) {
      nextErrors.maxPrice = [L("Maximum price must be at least the minimum price.", "अधिकतम दर न्यूनतम दर से कम नहीं हो सकती।")];
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(form.effectiveFrom)) {
      nextErrors.effectiveFrom = [L("Choose the date this price takes effect.", "इस दर के लागू होने की तारीख चुनें।")];
    }
    if (form.effectiveTo && form.effectiveTo < form.effectiveFrom) {
      nextErrors.effectiveTo = [L("End date must be on or after the start date.", "समाप्ति तिथि आरंभ तिथि के बाद होनी चाहिए।")];
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const payload: Record<string, unknown> = {
      roomCategory: form.roomCategory || "",
      minPrice: min,
      maxPrice: max,
      confidence: form.confidence,
      sourceId: form.sourceId,
      effectiveFrom: form.effectiveFrom,
      effectiveTo: form.effectiveTo || "",
      notes: form.notes.trim(),
      active: form.active,
      isDemo: form.isDemo,
    };
    if (mode === "create") {
      payload.providerId = form.providerId;
      payload.serviceId = form.serviceId;
    }

    setSaving(true);
    try {
      if (mode === "create") {
        await api.post<AdminPricingRecord>("/admin/pricing", payload);
      } else if (record) {
        await api.patch<AdminPricingRecord>(`/admin/pricing/${record.id}`, payload);
      }
      onSaved(
        mode === "create"
          ? L("Price record created.", "दर रिकॉर्ड जोड़ा गया।")
          : L("Price record updated.", "दर रिकॉर्ड अपडेट किया गया।"),
      );
    } catch (cause) {
      const fieldErrors = fieldErrorMap(cause);
      setErrors(fieldErrors);
      if (Object.keys(fieldErrors).length === 0 || fieldErrors.formErrors) {
        setFormError(errorMessage(cause));
      }
    } finally {
      setSaving(false);
    }
  };

  const editing = mode === "edit" && record;

  return (
    <AdminEditor
      title={
        editing
          ? `${L("Edit price", "दर संपादित करें")} — ${localizeServiceName(record.serviceName, undefined, lang)}`
          : L("Add price record", "दर रिकॉर्ड जोड़ें")
      }
      description={
        editing
          ? L(
              "Update the indicative range, confidence, source or validity. The provider and service of an existing record cannot be changed — create a new record instead.",
              "अनुमानित सीमा, भरोसा, स्रोत या वैधता अपडेट करें। मौजूदा रिकॉर्ड का अस्पताल व सेवा नहीं बदली जा सकती।",
            )
          : L(
              "Price records feed the public cost estimator immediately. Use whole rupees; room category is optional for day-care or standard pricing.",
              "दर रिकॉर्ड तुरंत खर्च अनुमानक में जुड़ जाते हैं। पूर्ण रुपये दर्ज करें; डे-केयर या सामान्य दर के लिए कमरा श्रेणी वैकल्पिक है।",
            )
      }
      onClose={onCancel}
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {formError ? (
          <Callout tone="error" title={L("Could not save the price record", "दर रिकॉर्ड सहेजा नहीं जा सका")}>
            <p>{formError}</p>
          </Callout>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2">
          {editing ? (
            <>
              <Field label={L("Provider", "अस्पताल")}>
                {(control) => <Input {...control} value={record.providerName} readOnly disabled />}
              </Field>
              <Field label={L("Service", "सेवा")}>
                {(control) => (
                  <Input {...control} value={localizeServiceName(record.serviceName, undefined, lang)} readOnly disabled />
                )}
              </Field>
            </>
          ) : (
            <>
              <Field label={L("Provider", "अस्पताल")} required error={errors.providerId?.[0]}>
                {(control) => (
                  <Select {...control} value={form.providerId} onChange={(event) => set("providerId", event.target.value)}>
                    <option value="">{L("Choose a provider", "अस्पताल चुनें")}</option>
                    {providers.map((provider) => (
                      <option key={provider.id} value={provider.id}>
                        {provider.name} — {localizeCity(provider.city, lang)}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
              <Field label={L("Service", "सेवा")} required error={errors.serviceId?.[0]}>
                {(control) => (
                  <Select {...control} value={form.serviceId} onChange={(event) => set("serviceId", event.target.value)}>
                    <option value="">{L("Choose a service", "सेवा चुनें")}</option>
                    {services.map((service) => (
                      <option key={service.id} value={service.id}>
                        {localizeServiceName(service.name, service.slug, lang)}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
            </>
          )}

          <Field
            label={L("Room category", "कमरा श्रेणी")}
            error={errors.roomCategory?.[0]}
            hint={L(
              "Leave as “No room category” for day-care, OPD or standard pricing.",
              "डे-केयर, OPD या सामान्य दरों के लिए 'कोई कमरा श्रेणी नहीं' चुनें।",
            )}
          >
            {(control) => (
              <Select
                {...control}
                value={form.roomCategory}
                onChange={(event) => set("roomCategory", event.target.value as "" | RoomCategory)}
              >
                <option value="">{L("No room category", "कोई कमरा श्रेणी नहीं")}</option>
                {ROOM_CATEGORIES.map((option) => (
                  <option key={option} value={option}>
                    {localizeRoomCategory(option, lang) || ROOM_CATEGORY_LABELS[option]}
                  </option>
                ))}
              </Select>
            )}
          </Field>

          <Field label={L("Confidence", "भरोसा स्तर")} required error={errors.confidence?.[0]}>
            {(control) => (
              <Select
                {...control}
                value={form.confidence}
                onChange={(event) => set("confidence", event.target.value as PriceConfidence)}
              >
                {PRICE_CONFIDENCES.map((option) => (
                  <option key={option} value={option}>
                    {localizeConfidence(option, lang) || PRICE_CONFIDENCE_LABELS[option]}
                  </option>
                ))}
              </Select>
            )}
          </Field>

          <Field label={L("Minimum price (₹)", "न्यूनतम दर (₹)")} required error={errors.minPrice?.[0]}>
            {(control) => (
              <Input
                {...control}
                type="number"
                inputMode="numeric"
                min={0}
                step={1}
                value={form.minPrice}
                onChange={(event) => set("minPrice", event.target.value)}
                placeholder="e.g. 18000"
              />
            )}
          </Field>
          <Field label={L("Maximum price (₹)", "अधिकतम दर (₹)")} required error={errors.maxPrice?.[0]}>
            {(control) => (
              <Input
                {...control}
                type="number"
                inputMode="numeric"
                min={0}
                step={1}
                value={form.maxPrice}
                onChange={(event) => set("maxPrice", event.target.value)}
                placeholder="e.g. 26000"
              />
            )}
          </Field>

          <Field label={L("Data source", "डेटा स्रोत")} required error={errors.sourceId?.[0]}>
            {(control) => (
              <Select {...control} value={form.sourceId} onChange={(event) => set("sourceId", event.target.value)}>
                <option value="">{L("Choose a data source", "डेटा स्रोत चुनें")}</option>
                {sources.map((source) => (
                  <option key={source.id} value={source.id}>
                    {source.name}
                  </option>
                ))}
              </Select>
            )}
          </Field>

          <Field label={L("Effective from", "लागू तिथि (से)")} required error={errors.effectiveFrom?.[0]}>
            {(control) => (
              <Input
                {...control}
                type="date"
                value={form.effectiveFrom}
                onChange={(event) => set("effectiveFrom", event.target.value)}
              />
            )}
          </Field>
          <Field
            label={L("Effective to", "वैध तिथि (तक)")}
            optionalLabel
            error={errors.effectiveTo?.[0]}
            hint={L("Leave blank for an open-ended price.", "खुली अवधि के लिए खाली छोड़ें।")}
          >
            {(control) => (
              <Input
                {...control}
                type="date"
                value={form.effectiveTo}
                onChange={(event) => set("effectiveTo", event.target.value)}
              />
            )}
          </Field>

          <Field label={L("Notes", "नोट्स")} optionalLabel error={errors.notes?.[0]} className="sm:col-span-2">
            {(control) => (
              <Textarea
                {...control}
                value={form.notes}
                onChange={(event) => set("notes", event.target.value)}
                rows={2}
                maxLength={600}
                placeholder={L(
                  "What is included or excluded in this price? Any caveats?",
                  "इस दर में क्या शामिल या बाहर है?",
                )}
              />
            )}
          </Field>
        </div>

        <div className="flex flex-wrap gap-x-6 gap-y-2 rounded-xl border border-border bg-muted/30 p-3.5">
          <Checkbox
            checked={form.active}
            onChange={(event) => set("active", event.target.checked)}
            label={L("Active (used by the estimator and search filters)", "सक्रिय (अनुमानक और खोज में उपयोग होता है)")}
          />
          <Checkbox
            checked={form.isDemo}
            onChange={(event) => set("isDemo", event.target.checked)}
            label={L("Synthetic demo price (not a provider quote)", "सिंथेटिक डेमो दर (अस्पताल कोट नहीं)")}
          />
        </div>

        <FormActions
          saving={saving}
          onCancel={onCancel}
          submitLabel={editing ? L("Save changes", "बदलाव सहेजें") : L("Create price record", "दर रिकॉर्ड बनाएं")}
          icon={editing ? undefined : Plus}
        />
      </form>
    </AdminEditor>
  );
}
