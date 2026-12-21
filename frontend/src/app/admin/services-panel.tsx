"use client";

import { Pencil, Plus } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import type { AdminService, ServiceCategory } from "@medilo/shared";
import { SERVICE_CATEGORIES, SERVICE_CATEGORY_LABELS } from "@medilo/shared";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/field";
import { LoadingState } from "@/components/ui/primitives";
import { api, errorMessage, fieldErrorMap } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { useLanguage } from "@/lib/language-context";
import { localizeServiceCategory, localizeServiceDesc, localizeServiceName } from "@/lib/localize-data";
import { invalidateCatalog } from "@/lib/use-catalog";
import {
  AdminEditor,
  AdminErrorCallout,
  BoolBadge,
  FormActions,
  Notice,
  TableRegion,
} from "./admin-shared";

type EditorState = { mode: "create" } | { mode: "edit"; service: AdminService } | null;

export function ServicesPanel() {
  const { L, lang } = useLanguage();
  const [items, setItems] = useState<AdminService[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);
  const [editor, setEditor] = useState<EditorState>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    api
      .get<AdminService[]>("/admin/services")
      .then((result) => {
        if (active) setItems(result.data);
      })
      .catch((cause) => {
        if (active) setError(errorMessage(cause));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [nonce]);

  const handleSaved = (message: string) => {
    setEditor(null);
    setNotice(message);
    invalidateCatalog();
    setNonce((value) => value + 1);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-ink-soft">
          {L(
            "Services are the treatments, tests and follow-ups used by the directory and the cost estimator.",
            "सेवाएँ वे इलाज, जांच और फ़ॉलो-अप हैं जिनका उपयोग निर्देशिका और खर्च अनुमानक में होता है।",
          )}
        </p>
        <Button
          className="shrink-0 self-start sm:self-auto"
          onClick={() => {
            setEditor({ mode: "create" });
            setNotice(null);
          }}
        >
          <Plus aria-hidden="true" />
          {L("Add service", "सेवा जोड़ें")}
        </Button>
      </div>

      <Notice message={notice} />

      {editor?.mode === "create" ? (
        <ServiceForm key="create" mode="create" onSaved={handleSaved} onCancel={() => setEditor(null)} />
      ) : null}
      {editor?.mode === "edit" ? (
        <ServiceForm
          key={editor.service.id}
          mode="edit"
          service={editor.service}
          onSaved={handleSaved}
          onCancel={() => setEditor(null)}
        />
      ) : null}

      {error ? (
        <AdminErrorCallout
          title={L("Could not load services", "सेवाएँ लोड नहीं हो सकीं")}
          message={error}
          onRetry={() => setNonce((value) => value + 1)}
        />
      ) : loading && items.length === 0 ? (
        <LoadingState label={L("Loading services…", "सेवाएँ लोड हो रही हैं…")} />
      ) : items.length === 0 ? (
        <div className="surface-card px-6 py-10 text-center text-sm text-muted-foreground">
          {L(
            "No services yet. Add the first service to use it in pricing records.",
            "अभी कोई सेवा नहीं है। दर रिकॉर्ड में उपयोग करने के लिए पहली सेवा जोड़ें।",
          )}
        </div>
      ) : (
        <TableRegion label={L("Services table", "सेवा तालिका")}>
          <table className="w-full min-w-[820px] border-collapse text-left text-sm">
            <thead className="bg-muted text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th scope="col" className="px-4 py-3 font-semibold">{L("Service", "सेवा")}</th>
                <th scope="col" className="px-4 py-3 font-semibold">{L("Category", "श्रेणी")}</th>
                <th scope="col" className="px-4 py-3 font-semibold">{L("Description", "विवरण")}</th>
                <th scope="col" className="px-4 py-3 font-semibold">{L("Flags", "स्थिति")}</th>
                <th scope="col" className="px-4 py-3 font-semibold">{L("Updated", "अपडेट")}</th>
                <th scope="col" className="px-4 py-3 text-right font-semibold">{L("Actions", "कार्रवाई")}</th>
              </tr>
            </thead>
            <tbody className={`divide-y divide-border ${loading ? "opacity-60" : ""}`} aria-busy={loading || undefined}>
              {items.map((service) => (
                <tr key={service.id} className="align-top">
                  <td className="px-4 py-3">
                    <p className="font-medium text-foreground">
                      {localizeServiceName(service.name, service.slug, lang)}
                    </p>
                    <p className="text-xs text-muted-foreground">/{service.slug}</p>
                  </td>
                  <td className="px-4 py-3">
                    <Badge size="sm" tone="teal">
                      {localizeServiceCategory(service.category, lang) ||
                        SERVICE_CATEGORY_LABELS[service.category] ||
                        service.category}
                    </Badge>
                  </td>
                  <td className="max-w-80 px-4 py-3 text-xs leading-relaxed text-ink-soft">
                    {localizeServiceDesc(service.description, service.slug, lang)}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      <BoolBadge
                        value={service.active}
                        trueLabel={L("Active", "सक्रिय")}
                        falseLabel={L("Inactive", "निष्क्रिय")}
                        trueTone="green"
                        falseTone="red"
                      />
                      {service.isDemo ? (
                        <Badge size="sm" tone="amber">
                          {L("Demo", "डेमो")}
                        </Badge>
                      ) : null}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs text-muted-foreground">{formatDate(service.updatedAt)}</td>
                  <td className="px-4 py-3 text-right">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setEditor({ mode: "edit", service });
                        setNotice(null);
                      }}
                      aria-label={`${L("Edit", "संपादित करें")} ${service.name}`}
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
      )}
    </div>
  );
}

function ServiceForm({
  mode,
  service,
  onSaved,
  onCancel,
}: {
  mode: "create" | "edit";
  service?: AdminService;
  onSaved: (message: string) => void;
  onCancel: () => void;
}) {
  const { L, lang } = useLanguage();
  const [name, setName] = useState(service?.name ?? "");
  const [category, setCategory] = useState<ServiceCategory>(service?.category ?? "consultation");
  const [description, setDescription] = useState(service?.description ?? "");
  const [isDemo, setIsDemo] = useState(service?.isDemo ?? false);
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    const payload = {
      name: name.trim(),
      category,
      description: description.trim(),
      isDemo,
    };
    setSaving(true);
    try {
      if (mode === "create") {
        await api.post<AdminService>("/admin/services", payload);
      } else if (service) {
        await api.patch<AdminService>(`/admin/services/${service.id}`, payload);
      }
      onSaved(
        mode === "create"
          ? L("Service created.", "सेवा जोड़ी गई।")
          : L("Service updated.", "सेवा अपडेट की गई।"),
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
          ? L("Add service", "सेवा जोड़ें")
          : `${L("Edit", "संपादित करें")} ${service ? localizeServiceName(service.name, service.slug, lang) : L("service", "सेवा")}`
      }
      description={
        mode === "create"
          ? L(
              "New services get a slug automatically from the name and become available to pricing records right away.",
              "नई सेवा के लिए स्लग अपने आप बन जाता है और वह दर रिकॉर्ड के लिए तुरंत उपलब्ध हो जाती है।",
            )
          : L(
              "The slug stays the same so existing links and price records keep working.",
              "स्लग वही रहता है ताकि मौजूदा लिंक और दर रिकॉर्ड काम करते रहें।",
            )
      }
      onClose={onCancel}
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {formError ? (
          <Callout tone="error" title={L("Could not save the service", "सेवा सहेजी नहीं जा सकी")}>
            <p>{formError}</p>
          </Callout>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={L("Name", "नाम")} required error={errors.name?.[0]}>
            {(control) => (
              <Input
                {...control}
                value={name}
                onChange={(event) => setName(event.target.value)}
                maxLength={100}
                placeholder={L("e.g. ECG test", "जैसे: ईसीजी जांच")}
              />
            )}
          </Field>
          <Field label={L("Category", "श्रेणी")} required error={errors.category?.[0]}>
            {(control) => (
              <Select {...control} value={category} onChange={(event) => setCategory(event.target.value as ServiceCategory)}>
                {SERVICE_CATEGORIES.map((option) => (
                  <option key={option} value={option}>
                    {localizeServiceCategory(option, lang) || SERVICE_CATEGORY_LABELS[option]}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label={L("Description", "विवरण")} required error={errors.description?.[0]} className="sm:col-span-2">
            {(control) => (
              <Textarea {...control} value={description} onChange={(event) => setDescription(event.target.value)} rows={3} maxLength={800} />
            )}
          </Field>
        </div>

        <Checkbox
          checked={isDemo}
          onChange={(event) => setIsDemo(event.target.checked)}
          label={L("Synthetic demo service", "सिंथेटिक डेमो सेवा")}
        />

        <FormActions
          saving={saving}
          onCancel={onCancel}
          submitLabel={mode === "create" ? L("Create service", "सेवा बनाएं") : L("Save changes", "बदलाव सहेजें")}
          icon={mode === "create" ? Plus : undefined}
        />
      </form>
    </AdminEditor>
  );
}
