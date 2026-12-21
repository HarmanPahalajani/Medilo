"use client";

import { Pencil, Plus, RotateCcw, Search } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import type { AdminProvider, PaginationMeta, ProviderType } from "@medilo/shared";
import { PROVIDER_TYPE_LABELS, PROVIDER_TYPES } from "@medilo/shared";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/field";
import { LoadingState } from "@/components/ui/primitives";
import { api, errorMessage, fieldErrorMap, isAbortError } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { useLanguage } from "@/lib/language-context";
import { localizeCity, localizeProviderType, localizeSpecialtyName, localizeState } from "@/lib/localize-data";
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
  const { L, lang } = useLanguage();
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
            {L("Search providers", "अस्पताल खोजें")}
          </label>
          <Input
            id="admin-provider-search"
            type="search"
            value={qInput}
            onChange={(event) => setQInput(event.target.value)}
            placeholder={L("Search by name, city or slug…", "नाम, शहर या स्लग से खोजें…")}
            maxLength={80}
          />
          <Button type="submit" variant="outline" className="shrink-0">
            <Search aria-hidden="true" />
            {L("Search", "खोजें")}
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
          {L("Add provider", "अस्पताल जोड़ें")}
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
          title={L("Could not load providers", "अस्पताल लोड नहीं हो सके")}
          message={error}
          onRetry={() => setNonce((value) => value + 1)}
        />
      ) : loading && items.length === 0 ? (
        <LoadingState label={L("Loading providers…", "अस्पताल लोड हो रहे हैं…")} />
      ) : items.length === 0 ? (
        <div className="surface-card px-6 py-10 text-center text-sm text-muted-foreground">
          {q
            ? L(`No providers match “${q}”.`, `“${q}” से कोई अस्पताल नहीं मिला।`)
            : L("No providers match this view.", "इस दृश्य में कोई अस्पताल नहीं मिला।")}{" "}
          {q ? (
            <button type="button" onClick={clearSearch} className="font-semibold text-primary underline underline-offset-2">
              {L("Clear search", "खोज साफ़ करें")}
            </button>
          ) : null}
        </div>
      ) : (
        <>
          <TableRegion label={L("Providers table", "अस्पताल तालिका")}>
            <table className="w-full min-w-[860px] border-collapse text-left text-sm">
              <thead className="bg-muted text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">{L("Provider", "अस्पताल")}</th>
                  <th scope="col" className="px-4 py-3 font-semibold">{L("Type", "प्रकार")}</th>
                  <th scope="col" className="px-4 py-3 font-semibold">{L("Specialties", "विशेषज्ञताएँ")}</th>
                  <th scope="col" className="px-4 py-3 font-semibold">{L("Flags", "स्थिति")}</th>
                  <th scope="col" className="px-4 py-3 font-semibold">{L("Prices", "दरें")}</th>
                  <th scope="col" className="px-4 py-3 font-semibold">{L("Updated", "अपडेट")}</th>
                  <th scope="col" className="px-4 py-3 text-right font-semibold">{L("Actions", "कार्रवाई")}</th>
                </tr>
              </thead>
              <tbody className={`divide-y divide-border ${loading ? "opacity-60" : ""}`} aria-busy={loading || undefined}>
                {items.map((provider) => (
                  <tr key={provider.id} className="align-top">
                    <td className="px-4 py-3">
                      <p className="font-medium text-foreground">{provider.name}</p>
                      <p className="text-xs text-muted-foreground">/{provider.slug}</p>
                      <p className="text-xs text-muted-foreground">
                        {localizeCity(provider.city, lang)}, {localizeState(provider.state, lang)} — {provider.pincode}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-ink-soft">
                      {localizeProviderType(provider.type, lang) || PROVIDER_TYPE_LABELS[provider.type]}
                    </td>
                    <td className="max-w-56 px-4 py-3">
                      <p className="text-xs leading-relaxed text-ink-soft">
                        {provider.specialtyNames.length > 0
                          ? provider.specialtyNames.map((n) => localizeSpecialtyName(n, lang)).join(", ")
                          : "—"}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        <BoolBadge
                          value={provider.active}
                          trueLabel={L("Active", "सक्रिय")}
                          falseLabel={L("Inactive", "निष्क्रिय")}
                          trueTone="green"
                          falseTone="red"
                        />
                        <BoolBadge
                          value={provider.verified}
                          trueLabel={L("Verified", "सत्यापित")}
                          falseLabel={L("Unverified", "असत्यापित")}
                          trueTone="teal"
                          falseTone="outline"
                        />
                        {provider.isDemo ? (
                          <Badge size="sm" tone="amber">
                            {L("Demo", "डेमो")}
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
                        aria-label={`${L("Edit", "संपादित करें")} ${provider.name}`}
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
          <Pagination meta={meta} onPage={setPage} disabled={loading} label={L("Provider pages", "अस्पताल पृष्ठ")} />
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
  const { L, lang } = useLanguage();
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
    if (form.specialtyIds.length === 0)
      nextErrors.specialtyIds = [L("Choose at least one specialty.", "कम से कम एक विशेषज्ञता चुनें।")];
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
      onSaved(
        mode === "create"
          ? L("Provider created.", "अस्पताल जोड़ा गया।")
          : L("Provider updated.", "अस्पताल अपडेट किया गया।"),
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

  return (
    <AdminEditor
      title={
        mode === "create"
          ? L("Add provider", "अस्पताल जोड़ें")
          : `${L("Edit", "संपादित करें")} ${provider?.name ?? L("provider", "अस्पताल")}`
      }
      description={
        mode === "create"
          ? L(
              "New providers get a URL slug automatically from the name. Changes appear on public pages immediately and are written to the audit trail.",
              "नए अस्पताल के लिए URL स्लग अपने आप बन जाता है। बदलाव सार्वजनिक पृष्ठों पर तुरंत दिखते हैं और ऑडिट ट्रेल में दर्ज होते हैं।",
            )
          : L(
              "Update the listing. Leave the website blank to keep the current website unchanged. Changes are recorded in the audit trail.",
              "जानकारी अपडेट करें। मौजूदा वेबसाइट रखने के लिए वेबसाइट फ़ील्ड खाली छोड़ें। बदलाव ऑडिट ट्रेल में दर्ज होते हैं।",
            )
      }
      onClose={onCancel}
    >
      <form onSubmit={handleSubmit} className="space-y-5" noValidate>
        {formError ? (
          <Callout tone="error" title={L("Could not save the provider", "अस्पताल सहेजा नहीं जा सका")}>
            <p>{formError}</p>
          </Callout>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={L("Name", "नाम")} required error={errors.name?.[0]} className="sm:col-span-2">
            {(control) => (
              <Input
                {...control}
                value={form.name}
                onChange={(event) => set("name", event.target.value)}
                maxLength={120}
                placeholder={L("e.g. Sunrise Multispeciality Hospital", "जैसे: सनराइज मल्टीस्पेशलिटी अस्पताल")}
              />
            )}
          </Field>
          <Field label={L("Provider type", "संस्थान प्रकार")} required error={errors.type?.[0]}>
            {(control) => (
              <Select {...control} value={form.type} onChange={(event) => set("type", event.target.value as ProviderType)}>
                {PROVIDER_TYPES.map((option) => (
                  <option key={option} value={option}>
                    {localizeProviderType(option, lang) || PROVIDER_TYPE_LABELS[option]}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label={L("Phone", "फ़ोन नंबर")} required error={errors.phone?.[0]}>
            {(control) => (
              <Input {...control} value={form.phone} onChange={(event) => set("phone", event.target.value)} maxLength={24} placeholder="+91 141 000 0000" />
            )}
          </Field>
          <Field label={L("Description", "विवरण")} required error={errors.description?.[0]} className="sm:col-span-2">
            {(control) => (
              <Textarea {...control} value={form.description} onChange={(event) => set("description", event.target.value)} rows={3} maxLength={1200} />
            )}
          </Field>
          <Field label={L("Address line", "पता")} required error={errors.addressLine?.[0]} className="sm:col-span-2">
            {(control) => (
              <Input {...control} value={form.addressLine} onChange={(event) => set("addressLine", event.target.value)} maxLength={240} />
            )}
          </Field>
          <Field label={L("City", "शहर")} required error={errors.city?.[0]}>
            {(control) => (
              <Input {...control} value={form.city} onChange={(event) => set("city", event.target.value)} maxLength={60} />
            )}
          </Field>
          <Field label={L("State", "राज्य")} required error={errors.state?.[0]}>
            {(control) => (
              <Input {...control} value={form.state} onChange={(event) => set("state", event.target.value)} maxLength={60} />
            )}
          </Field>
          <Field label={L("PIN code", "पिन कोड")} required error={errors.pincode?.[0]} hint={L("6-digit Indian PIN code, first digit 1–9.", "6 अंकों का भारतीय पिन कोड (पहला अंक 1–9)।")}>
            {(control) => (
              <Input {...control} inputMode="numeric" value={form.pincode} onChange={(event) => set("pincode", event.target.value)} maxLength={6} placeholder="302001" />
            )}
          </Field>
          <Field label={L("Website", "वेबसाइट")} optionalLabel error={errors.website?.[0]}>
            {(control) => (
              <Input {...control} type="url" value={form.website} onChange={(event) => set("website", event.target.value)} maxLength={200} placeholder="https://example.invalid" />
            )}
          </Field>
          <Field label={L("Latitude", "अक्षांश (Latitude)")} required error={errors.latitude?.[0]} hint={L("Between 6 and 38 for India.", "भारत के लिए 6 और 38 के बीच।")}>
            {(control) => (
              <Input {...control} type="number" inputMode="decimal" step="any" value={form.latitude} onChange={(event) => set("latitude", event.target.value)} placeholder="26.9124" />
            )}
          </Field>
          <Field label={L("Longitude", "देशांतर (Longitude)")} required error={errors.longitude?.[0]} hint={L("Between 68 and 98 for India.", "भारत के लिए 68 और 98 के बीच।")}>
            {(control) => (
              <Input {...control} type="number" inputMode="decimal" step="any" value={form.longitude} onChange={(event) => set("longitude", event.target.value)} placeholder="75.7873" />
            )}
          </Field>
        </div>

        <fieldset className="space-y-2">
          <legend className="text-sm font-medium text-foreground">
            {L("Specialties", "विशेषज्ञताएँ")} <span className="text-destructive">*</span>
          </legend>
          {specialtiesError ? (
            <Callout tone="warning" title={L("Specialty list unavailable", "विशेषज्ञता सूची उपलब्ध नहीं")}>
              <p>{specialtiesError}</p>
              <Button variant="outline" size="sm" className="mt-1 self-start" onClick={onReloadSpecialties}>
                <RotateCcw aria-hidden="true" />
                {L("Try again", "पुनः प्रयास करें")}
              </Button>
            </Callout>
          ) : specialtiesLoading ? (
            <p className="text-sm text-muted-foreground">{L("Loading specialties…", "विशेषज्ञताएँ लोड हो रही हैं…")}</p>
          ) : specialties.length === 0 ? (
            <p className="text-sm text-muted-foreground">{L("No specialties found.", "कोई विशेषज्ञता नहीं मिली।")}</p>
          ) : (
            <div className="grid max-h-52 gap-2 overflow-y-auto rounded-xl border border-border bg-muted/30 p-3 sm:grid-cols-2">
              {specialties.map((specialty) => (
                <Checkbox
                  key={specialty.id}
                  checked={form.specialtyIds.includes(specialty.id)}
                  onChange={() => toggleSpecialty(specialty.id)}
                  label={localizeSpecialtyName(specialty.name, lang)}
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
          <legend className="px-1 text-sm font-medium text-foreground">
            {L("Status & labelling", "स्थिति और लेबल")}
          </legend>
          <Checkbox
            checked={form.active}
            onChange={(event) => set("active", event.target.checked)}
            label={L("Active (visible on public pages)", "सक्रिय (सार्वजनिक पृष्ठों पर दिखता है)")}
          />
          <Checkbox
            checked={form.verified}
            onChange={(event) => set("verified", event.target.checked)}
            label={L("Verified listing", "सत्यापित सूचीबद्धता")}
          />
          <Checkbox
            checked={form.isDemo}
            onChange={(event) => set("isDemo", event.target.checked)}
            label={L("Synthetic demo profile", "सिंथेटिक डेमो प्रोफ़ाइल")}
          />
        </fieldset>

        <FormActions
          saving={saving}
          onCancel={onCancel}
          submitLabel={mode === "create" ? L("Create provider", "अस्पताल बनाएं") : L("Save changes", "बदलाव सहेजें")}
          icon={mode === "create" ? Plus : undefined}
        />
      </form>
    </AdminEditor>
  );
}
