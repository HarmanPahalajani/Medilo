"use client";

import { Pencil, Plus, RotateCcw } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import type {
  AdminPricingRecord,
  AdminProvider,
  PaginationMeta,
  PriceConfidence,
  RoomCategory,
} from "@swasthya/shared";
import {
  PRICE_CONFIDENCES,
  PRICE_CONFIDENCE_LABELS,
  ROOM_CATEGORIES,
  ROOM_CATEGORY_LABELS,
} from "@swasthya/shared";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/field";
import { LoadingState } from "@/components/ui/primitives";
import { api, errorMessage, fieldErrorMap, isAbortError } from "@/lib/api";
import { formatDate, formatInrRange } from "@/lib/format";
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
        <Field label="Filter by provider">
          {(control) => (
            <Select
              {...control}
              value={filterProviderId}
              onChange={(event) => {
                setFilterProviderId(event.target.value);
                setPage(1);
              }}
            >
              <option value="">All providers</option>
              {providers.map((provider) => (
                <option key={provider.id} value={provider.id}>
                  {provider.name} — {provider.city}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Filter by service">
          {(control) => (
            <Select
              {...control}
              value={filterServiceId}
              onChange={(event) => {
                setFilterServiceId(event.target.value);
                setPage(1);
              }}
            >
              <option value="">All services</option>
              {services.map((service) => (
                <option key={service.id} value={service.id}>
                  {service.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Status">
          {(control) => (
            <Select
              {...control}
              value={filterActive}
              onChange={(event) => {
                setFilterActive(event.target.value);
                setPage(1);
              }}
            >
              <option value="all">All</option>
              <option value="true">Active only</option>
              <option value="false">Inactive only</option>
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
          Add price record
        </Button>
      </div>

      {providersError ? (
        <Callout tone="warning" title="Provider list unavailable">
          <p>{providersError}</p>
          <Button variant="outline" size="sm" className="mt-1 self-start" onClick={() => setProvidersNonce((value) => value + 1)}>
            <RotateCcw aria-hidden="true" />
            Try again
          </Button>
        </Callout>
      ) : null}

      <Notice message={notice} />

      {editor?.mode === "create" ? (
        catalogError && !catalog ? (
          <Callout tone="warning" title="Cannot open the price editor yet">
            <p>{catalogError}</p>
            <Button variant="outline" size="sm" className="mt-1 self-start" onClick={reloadCatalog}>
              <RotateCcw aria-hidden="true" />
              Try again
            </Button>
          </Callout>
        ) : !catalogReady ? (
          <LoadingState label="Loading services and data sources…" />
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
          <LoadingState label="Loading services and data sources…" />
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
          title="Could not load price records"
          message={error}
          onRetry={() => setNonce((value) => value + 1)}
        />
      ) : loading && items.length === 0 ? (
        <LoadingState label="Loading price records…" />
      ) : items.length === 0 ? (
        <div className="surface-card px-6 py-10 text-center text-sm text-muted-foreground">
          No price records match these filters.
        </div>
      ) : (
        <>
          <TableRegion label="Price records table">
            <table className="w-full min-w-[1040px] border-collapse text-left text-sm">
              <thead className="bg-muted text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">Provider</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Service</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Indicative range</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Confidence</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Source &amp; validity</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Flags</th>
                  <th scope="col" className="px-4 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className={`divide-y divide-border ${loading ? "opacity-60" : ""}`} aria-busy={loading || undefined}>
                {items.map((record) => (
                  <tr key={record.id} className="align-top">
                    <td className="px-4 py-3">
                      <p className="font-medium text-foreground">{record.providerName}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-foreground">{record.serviceName}</p>
                      <Badge size="sm" tone="neutral" className="mt-1">
                        {record.roomCategory ? ROOM_CATEGORY_LABELS[record.roomCategory] : "No room category"}
                      </Badge>
                    </td>
                    <td className="tabular px-4 py-3 font-medium text-foreground">
                      {formatInrRange(record.minPrice, record.maxPrice)}
                    </td>
                    <td className="px-4 py-3">
                      <Badge size="sm" tone={CONFIDENCE_TONE[record.confidence]}>
                        {PRICE_CONFIDENCE_LABELS[record.confidence]}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-xs text-ink-soft">
                      <p className="font-medium text-foreground">{record.sourceName}</p>
                      <p className="mt-0.5 text-muted-foreground">
                        {formatDate(record.effectiveFrom)} – {record.effectiveTo ? formatDate(record.effectiveTo) : "open-ended"}
                      </p>
                      <p className="text-muted-foreground">Updated {formatDate(record.lastUpdatedAt)}</p>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        <BoolBadge value={record.active} trueLabel="Active" falseLabel="Inactive" trueTone="green" falseTone="red" />
                        {record.isDemo ? (
                          <Badge size="sm" tone="amber">
                            Demo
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
                        aria-label={`Edit price for ${record.serviceName} at ${record.providerName}`}
                      >
                        <Pencil aria-hidden="true" />
                        Edit
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableRegion>
          <Pagination meta={meta} onPage={setPage} disabled={loading} label="Price record pages" />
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
  services: Array<{ id: string; name: string }>;
  sources: Array<{ id: string; name: string }>;
  initialProviderId?: string;
  initialServiceId?: string;
  onSaved: (message: string) => void;
  onCancel: () => void;
}) {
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
      if (!form.providerId) nextErrors.providerId = ["Choose a provider."];
      if (!form.serviceId) nextErrors.serviceId = ["Choose a service."];
    }
    if (!form.sourceId) nextErrors.sourceId = ["Choose a data source."];
    const min = Number(form.minPrice);
    const max = Number(form.maxPrice);
    if (form.minPrice.trim() === "" || !Number.isFinite(min) || !Number.isInteger(min) || min < 0) {
      nextErrors.minPrice = ["Enter a whole-rupee minimum of 0 or more."];
    }
    if (form.maxPrice.trim() === "" || !Number.isFinite(max) || !Number.isInteger(max) || max < 0) {
      nextErrors.maxPrice = ["Enter a whole-rupee maximum of 0 or more."];
    }
    if (!nextErrors.minPrice && !nextErrors.maxPrice && max < min) {
      nextErrors.maxPrice = ["Maximum price must be at least the minimum price."];
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(form.effectiveFrom)) {
      nextErrors.effectiveFrom = ["Choose the date this price takes effect."];
    }
    if (form.effectiveTo && form.effectiveTo < form.effectiveFrom) {
      nextErrors.effectiveTo = ["End date must be on or after the start date."];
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
      onSaved(mode === "create" ? "Price record created." : "Price record updated.");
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
      title={editing ? `Edit price — ${record.serviceName}` : "Add price record"}
      description={
        editing
          ? "Update the indicative range, confidence, source or validity. The provider and service of an existing record cannot be changed — create a new record instead."
          : "Price records feed the public cost estimator immediately. Use whole rupees; room category is optional for day-care or standard pricing."
      }
      onClose={onCancel}
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {formError ? (
          <Callout tone="error" title="Could not save the price record">
            <p>{formError}</p>
          </Callout>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2">
          {editing ? (
            <>
              <Field label="Provider">
                {(control) => <Input {...control} value={record.providerName} readOnly disabled />}
              </Field>
              <Field label="Service">
                {(control) => <Input {...control} value={record.serviceName} readOnly disabled />}
              </Field>
            </>
          ) : (
            <>
              <Field label="Provider" required error={errors.providerId?.[0]}>
                {(control) => (
                  <Select {...control} value={form.providerId} onChange={(event) => set("providerId", event.target.value)}>
                    <option value="">Choose a provider</option>
                    {providers.map((provider) => (
                      <option key={provider.id} value={provider.id}>
                        {provider.name} — {provider.city}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
              <Field label="Service" required error={errors.serviceId?.[0]}>
                {(control) => (
                  <Select {...control} value={form.serviceId} onChange={(event) => set("serviceId", event.target.value)}>
                    <option value="">Choose a service</option>
                    {services.map((service) => (
                      <option key={service.id} value={service.id}>
                        {service.name}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
            </>
          )}

          <Field label="Room category" error={errors.roomCategory?.[0]} hint="Leave as “No room category” for day-care, OPD or standard pricing.">
            {(control) => (
              <Select
                {...control}
                value={form.roomCategory}
                onChange={(event) => set("roomCategory", event.target.value as "" | RoomCategory)}
              >
                <option value="">No room category</option>
                {ROOM_CATEGORIES.map((option) => (
                  <option key={option} value={option}>
                    {ROOM_CATEGORY_LABELS[option]}
                  </option>
                ))}
              </Select>
            )}
          </Field>

          <Field label="Confidence" required error={errors.confidence?.[0]}>
            {(control) => (
              <Select
                {...control}
                value={form.confidence}
                onChange={(event) => set("confidence", event.target.value as PriceConfidence)}
              >
                {PRICE_CONFIDENCES.map((option) => (
                  <option key={option} value={option}>
                    {PRICE_CONFIDENCE_LABELS[option]}
                  </option>
                ))}
              </Select>
            )}
          </Field>

          <Field label="Minimum price (₹)" required error={errors.minPrice?.[0]}>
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
          <Field label="Maximum price (₹)" required error={errors.maxPrice?.[0]}>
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

          <Field label="Data source" required error={errors.sourceId?.[0]}>
            {(control) => (
              <Select {...control} value={form.sourceId} onChange={(event) => set("sourceId", event.target.value)}>
                <option value="">Choose a data source</option>
                {sources.map((source) => (
                  <option key={source.id} value={source.id}>
                    {source.name}
                  </option>
                ))}
              </Select>
            )}
          </Field>

          <Field label="Effective from" required error={errors.effectiveFrom?.[0]}>
            {(control) => (
              <Input
                {...control}
                type="date"
                value={form.effectiveFrom}
                onChange={(event) => set("effectiveFrom", event.target.value)}
              />
            )}
          </Field>
          <Field label="Effective to" optionalLabel error={errors.effectiveTo?.[0]} hint="Leave blank for an open-ended price.">
            {(control) => (
              <Input
                {...control}
                type="date"
                value={form.effectiveTo}
                onChange={(event) => set("effectiveTo", event.target.value)}
              />
            )}
          </Field>

          <Field label="Notes" optionalLabel error={errors.notes?.[0]} className="sm:col-span-2">
            {(control) => (
              <Textarea
                {...control}
                value={form.notes}
                onChange={(event) => set("notes", event.target.value)}
                rows={2}
                maxLength={600}
                placeholder="What is included or excluded in this price? Any caveats?"
              />
            )}
          </Field>
        </div>

        <div className="flex flex-wrap gap-x-6 gap-y-2 rounded-xl border border-border bg-muted/30 p-3.5">
          <Checkbox checked={form.active} onChange={(event) => set("active", event.target.checked)} label="Active (used by the estimator and search filters)" />
          <Checkbox checked={form.isDemo} onChange={(event) => set("isDemo", event.target.checked)} label="Synthetic demo price (not a provider quote)" />
        </div>

        <FormActions
          saving={saving}
          onCancel={onCancel}
          submitLabel={editing ? "Save changes" : "Create price record"}
          icon={editing ? undefined : Plus}
        />
      </form>
    </AdminEditor>
  );
}
