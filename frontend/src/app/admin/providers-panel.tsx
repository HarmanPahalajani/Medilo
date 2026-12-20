"use client";

import { Pencil, Plus, RotateCcw, Search } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import type { AdminProvider, PaginationMeta, ProviderType } from "@swasthya/shared";
import { PROVIDER_TYPE_LABELS, PROVIDER_TYPES } from "@swasthya/shared";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/field";
import { LoadingState } from "@/components/ui/primitives";
import { api, errorMessage, fieldErrorMap, isAbortError } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { invalidateCatalog, useCatalog } from "@/lib/use-catalog";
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

interface ProviderFormState {
  name: string;
  type: ProviderType;
  description: string;
  addressLine: string;
  city: string;
  state: string;
  pincode: string;
  latitude: string;
  longitude: string;
  phone: string;
  website: string;
  specialtyIds: string[];
  verified: boolean;
  active: boolean;
  isDemo: boolean;
}

const EMPTY_FORM: ProviderFormState = {
  name: "",
  type: "hospital",
  description: "",
  addressLine: "",
  city: "",
  state: "",
  pincode: "",
  latitude: "",
  longitude: "",
  phone: "",
  website: "",
  specialtyIds: [],
  verified: false,
  active: true,
  isDemo: false,
};

function fromProvider(provider: AdminProvider): ProviderFormState {
  return {
    name: provider.name,
    type: provider.type,
    description: provider.description,
    addressLine: provider.addressLine,
    city: provider.city,
    state: provider.state,
    pincode: provider.pincode,
    latitude: String(provider.latitude),
    longitude: String(provider.longitude),
    phone: provider.phone,
    website: provider.website ?? "",
    specialtyIds: provider.specialtyIds,
    verified: provider.verified,
    active: provider.active,
    isDemo: provider.isDemo,
  };
}

type EditorState = { mode: "create" } | { mode: "edit"; provider: AdminProvider } | null;

export function ProvidersPanel() {
  const { catalog, loading: catalogLoading, error: catalogError, reload: reloadCatalog } = useCatalog();

  const [qInput, setQInput] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<AdminProvider[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);
  const [editor, setEditor] = useState<EditorState>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    api
      .get<AdminProvider[]>(
        "/admin/providers",
        { q: q || undefined, page, pageSize: PAGE_SIZE },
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
  }, [q, page, nonce]);

  const handleSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setNotice(null);
    setPage(1);
    setQ(qInput.trim());
  };

  const clearSearch = () => {
    setQInput("");
    setQ("");
    setPage(1);
  };

  const handleSaved = (message: string) => {
    setEditor(null);
    setNotice(message);
    invalidateCatalog();
    setNonce((value) => value + 1);
  };

  const specialties = catalog?.specialties ?? [];

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <form onSubmit={handleSearch} role="search" className="flex w-full max-w-md gap-2">
          <label htmlFor="admin-provider-search" className="sr-only">
            Search providers
          </label>
          <Input
            id="admin-provider-search"
            type="search"
            value={qInput}
            onChange={(event) => setQInput(event.target.value)}
            placeholder="Search by name, city or slug…"
            maxLength={80}
          />
          <Button type="submit" variant="outline" className="shrink-0">
            <Search aria-hidden="true" />
            Search
          </Button>
        </form>
        <Button
          className="shrink-0 self-start sm:self-auto"
          onClick={() => {
            setEditor({ mode: "create" });
            setNotice(null);
          }}
        >
          <Plus aria-hidden="true" />
          Add provider
        </Button>
      </div>

      <Notice message={notice} />

      {editor?.mode === "create" ? (
        <ProviderForm
          key="create"
          mode="create"
          specialties={specialties}
          specialtiesLoading={catalogLoading && !catalog}
          specialtiesError={catalogError}
          onReloadSpecialties={reloadCatalog}
          onSaved={handleSaved}
          onCancel={() => setEditor(null)}
        />
      ) : null}
      {editor?.mode === "edit" ? (
        <ProviderForm
          key={editor.provider.id}
          mode="edit"
          provider={editor.provider}
          specialties={specialties}
          specialtiesLoading={catalogLoading && !catalog}
          specialtiesError={catalogError}
          onReloadSpecialties={reloadCatalog}
          onSaved={handleSaved}
          onCancel={() => setEditor(null)}
        />
      ) : null}

      {error ? (
        <AdminErrorCallout
          title="Could not load providers"
          message={error}
          onRetry={() => setNonce((value) => value + 1)}
        />
      ) : loading && items.length === 0 ? (
        <LoadingState label="Loading providers…" />
      ) : items.length === 0 ? (
        <div className="surface-card px-6 py-10 text-center text-sm text-muted-foreground">
          No providers match {q ? `“${q}”` : "this view"}.{" "}
          {q ? (
            <button type="button" onClick={clearSearch} className="font-semibold text-primary underline underline-offset-2">
              Clear search
            </button>
          ) : null}
        </div>
      ) : (
        <>
          <TableRegion label="Providers table">
            <table className="w-full min-w-[860px] border-collapse text-left text-sm">
              <thead className="bg-muted text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">Provider</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Type</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Specialties</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Flags</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Prices</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Updated</th>
                  <th scope="col" className="px-4 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className={`divide-y divide-border ${loading ? "opacity-60" : ""}`} aria-busy={loading || undefined}>
                {items.map((provider) => (
                  <tr key={provider.id} className="align-top">
                    <td className="px-4 py-3">
                      <p className="font-medium text-foreground">{provider.name}</p>
                      <p className="text-xs text-muted-foreground">/{provider.slug}</p>
                      <p className="text-xs text-muted-foreground">
                        {provider.city}, {provider.state} — {provider.pincode}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-ink-soft">{PROVIDER_TYPE_LABELS[provider.type]}</td>
                    <td className="max-w-56 px-4 py-3">
                      <p className="text-xs leading-relaxed text-ink-soft">
                        {provider.specialtyNames.length > 0 ? provider.specialtyNames.join(", ") : "—"}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        <BoolBadge value={provider.active} trueLabel="Active" falseLabel="Inactive" trueTone="green" falseTone="red" />
                        <BoolBadge value={provider.verified} trueLabel="Verified" falseLabel="Unverified" trueTone="teal" falseTone="outline" />
                        {provider.isDemo ? (
                          <Badge size="sm" tone="amber">
                            Demo
                          </Badge>
                        ) : null}
                      </div>
                    </td>
                    <td className="tabular px-4 py-3 text-ink-soft">{provider.pricingCount}</td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">{formatDate(provider.updatedAt)}</td>
                    <td className="px-4 py-3 text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setEditor({ mode: "edit", provider });
                          setNotice(null);
                        }}
                        aria-label={`Edit ${provider.name}`}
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
          <Pagination meta={meta} onPage={setPage} disabled={loading} label="Provider pages" />
        </>
      )}
    </div>
  );
}

function ProviderForm({
  mode,
  provider,
  specialties,
  specialtiesLoading,
  specialtiesError,
  onReloadSpecialties,
  onSaved,
  onCancel,
}: {
  mode: "create" | "edit";
  provider?: AdminProvider;
  specialties: Array<{ id: string; name: string }>;
  specialtiesLoading: boolean;
  specialtiesError: string | null;
  onReloadSpecialties: () => void;
  onSaved: (message: string) => void;
  onCancel: () => void;
}) {
  const [form, setForm] = useState<ProviderFormState>(() =>
    provider ? fromProvider(provider) : EMPTY_FORM,
  );
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const set = <K extends keyof ProviderFormState>(key: K, value: ProviderFormState[K]) => {
    setForm((previous) => ({ ...previous, [key]: value }));
  };

  const toggleSpecialty = (id: string) => {
    setForm((previous) => ({
      ...previous,
      specialtyIds: previous.specialtyIds.includes(id)
        ? previous.specialtyIds.filter((item) => item !== id)
        : [...previous.specialtyIds, id],
    }));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    const nextErrors: Record<string, string[]> = {};
    if (form.specialtyIds.length === 0) nextErrors.specialtyIds = ["Choose at least one specialty."];
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const payload: Record<string, unknown> = {
      name: form.name.trim(),
      type: form.type,
      description: form.description.trim(),
      addressLine: form.addressLine.trim(),
      city: form.city.trim(),
      state: form.state.trim(),
      pincode: form.pincode.trim(),
      latitude: form.latitude.trim() === "" ? null : Number(form.latitude),
      longitude: form.longitude.trim() === "" ? null : Number(form.longitude),
      phone: form.phone.trim(),
      specialtyIds: form.specialtyIds,
      verified: form.verified,
      active: form.active,
      isDemo: form.isDemo,
    };
    if (form.website.trim()) payload.website = form.website.trim();

    setSaving(true);
    try {
      if (mode === "create") {
        await api.post<AdminProvider>("/admin/providers", payload);
      } else if (provider) {
        await api.patch<AdminProvider>(`/admin/providers/${provider.id}`, payload);
      }
      onSaved(mode === "create" ? "Provider created." : "Provider updated.");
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

  return (
    <AdminEditor
      title={mode === "create" ? "Add provider" : `Edit ${provider?.name ?? "provider"}`}
      description={
        mode === "create"
          ? "New providers get a URL slug automatically from the name. Changes appear on public pages immediately and are written to the audit trail."
          : "Update the listing. Leave the website blank to keep the current website unchanged. Changes are recorded in the audit trail."
      }
      onClose={onCancel}
    >
      <form onSubmit={handleSubmit} className="space-y-5" noValidate>
        {formError ? (
          <Callout tone="error" title="Could not save the provider">
            <p>{formError}</p>
          </Callout>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name" required error={errors.name?.[0]} className="sm:col-span-2">
            {(control) => (
              <Input {...control} value={form.name} onChange={(event) => set("name", event.target.value)} maxLength={120} placeholder="e.g. Sunrise Multispeciality Hospital" />
            )}
          </Field>
          <Field label="Provider type" required error={errors.type?.[0]}>
            {(control) => (
              <Select {...control} value={form.type} onChange={(event) => set("type", event.target.value as ProviderType)}>
                {PROVIDER_TYPES.map((option) => (
                  <option key={option} value={option}>
                    {PROVIDER_TYPE_LABELS[option]}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Phone" required error={errors.phone?.[0]}>
            {(control) => (
              <Input {...control} value={form.phone} onChange={(event) => set("phone", event.target.value)} maxLength={24} placeholder="+91 141 000 0000" />
            )}
          </Field>
          <Field label="Description" required error={errors.description?.[0]} className="sm:col-span-2">
            {(control) => (
              <Textarea {...control} value={form.description} onChange={(event) => set("description", event.target.value)} rows={3} maxLength={1200} />
            )}
          </Field>
          <Field label="Address line" required error={errors.addressLine?.[0]} className="sm:col-span-2">
            {(control) => (
              <Input {...control} value={form.addressLine} onChange={(event) => set("addressLine", event.target.value)} maxLength={240} />
            )}
          </Field>
          <Field label="City" required error={errors.city?.[0]}>
            {(control) => (
              <Input {...control} value={form.city} onChange={(event) => set("city", event.target.value)} maxLength={60} />
            )}
          </Field>
          <Field label="State" required error={errors.state?.[0]}>
            {(control) => (
              <Input {...control} value={form.state} onChange={(event) => set("state", event.target.value)} maxLength={60} />
            )}
          </Field>
          <Field label="PIN code" required error={errors.pincode?.[0]} hint="6-digit Indian PIN code, first digit 1–9.">
            {(control) => (
              <Input {...control} inputMode="numeric" value={form.pincode} onChange={(event) => set("pincode", event.target.value)} maxLength={6} placeholder="302001" />
            )}
          </Field>
          <Field label="Website" optionalLabel error={errors.website?.[0]}>
            {(control) => (
              <Input {...control} type="url" value={form.website} onChange={(event) => set("website", event.target.value)} maxLength={200} placeholder="https://example.invalid" />
            )}
          </Field>
          <Field label="Latitude" required error={errors.latitude?.[0]} hint="Between 6 and 38 for India.">
            {(control) => (
              <Input {...control} type="number" inputMode="decimal" step="any" value={form.latitude} onChange={(event) => set("latitude", event.target.value)} placeholder="26.9124" />
            )}
          </Field>
          <Field label="Longitude" required error={errors.longitude?.[0]} hint="Between 68 and 98 for India.">
            {(control) => (
              <Input {...control} type="number" inputMode="decimal" step="any" value={form.longitude} onChange={(event) => set("longitude", event.target.value)} placeholder="75.7873" />
            )}
          </Field>
        </div>

        <fieldset className="space-y-2">
          <legend className="text-sm font-medium text-foreground">
            Specialties <span className="text-destructive">*</span>
          </legend>
          {specialtiesError ? (
            <Callout tone="warning" title="Specialty list unavailable">
              <p>{specialtiesError}</p>
              <Button variant="outline" size="sm" className="mt-1 self-start" onClick={onReloadSpecialties}>
                <RotateCcw aria-hidden="true" />
                Try again
              </Button>
            </Callout>
          ) : specialtiesLoading ? (
            <p className="text-sm text-muted-foreground">Loading specialties…</p>
          ) : specialties.length === 0 ? (
            <p className="text-sm text-muted-foreground">No specialties found.</p>
          ) : (
            <div className="grid max-h-52 gap-2 overflow-y-auto rounded-xl border border-border bg-muted/30 p-3 sm:grid-cols-2">
              {specialties.map((specialty) => (
                <Checkbox
                  key={specialty.id}
                  checked={form.specialtyIds.includes(specialty.id)}
                  onChange={() => toggleSpecialty(specialty.id)}
                  label={specialty.name}
                />
              ))}
            </div>
          )}
          {errors.specialtyIds?.[0] ? (
            <p role="alert" className="text-xs font-medium text-destructive">
              {errors.specialtyIds[0]}
            </p>
          ) : null}
        </fieldset>

        <fieldset className="grid gap-2.5 rounded-xl border border-border bg-muted/30 p-3.5 sm:grid-cols-4">
          <legend className="px-1 text-sm font-medium text-foreground">Status &amp; labelling</legend>
          <Checkbox
            checked={form.active}
            onChange={(event) => set("active", event.target.checked)}
            label="Active (visible on public pages)"
          />
          <Checkbox
            checked={form.verified}
            onChange={(event) => set("verified", event.target.checked)}
            label="Verified listing"
          />
          <Checkbox
            checked={form.isDemo}
            onChange={(event) => set("isDemo", event.target.checked)}
            label="Synthetic demo profile"
          />
        </fieldset>

        <FormActions
          saving={saving}
          onCancel={onCancel}
          submitLabel={mode === "create" ? "Create provider" : "Save changes"}
          icon={mode === "create" ? Plus : undefined}
        />
      </form>
    </AdminEditor>
  );
}
