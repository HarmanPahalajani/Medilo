"use client";

import { Pencil, Plus } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import type { AdminService, ServiceCategory } from "@swasthya/shared";
import { SERVICE_CATEGORIES, SERVICE_CATEGORY_LABELS } from "@swasthya/shared";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/field";
import { LoadingState } from "@/components/ui/primitives";
import { api, errorMessage, fieldErrorMap } from "@/lib/api";
import { formatDate } from "@/lib/format";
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
          Services are the treatments, tests and follow-ups used by the directory and the cost estimator.
        </p>
        <Button
          className="shrink-0 self-start sm:self-auto"
          onClick={() => {
            setEditor({ mode: "create" });
            setNotice(null);
          }}
        >
          <Plus aria-hidden="true" />
          Add service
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
          title="Could not load services"
          message={error}
          onRetry={() => setNonce((value) => value + 1)}
        />
      ) : loading && items.length === 0 ? (
        <LoadingState label="Loading services…" />
      ) : items.length === 0 ? (
        <div className="surface-card px-6 py-10 text-center text-sm text-muted-foreground">
          No services yet. Add the first service to use it in pricing records.
        </div>
      ) : (
        <TableRegion label="Services table">
          <table className="w-full min-w-[820px] border-collapse text-left text-sm">
            <thead className="bg-muted text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th scope="col" className="px-4 py-3 font-semibold">Service</th>
                <th scope="col" className="px-4 py-3 font-semibold">Category</th>
                <th scope="col" className="px-4 py-3 font-semibold">Description</th>
                <th scope="col" className="px-4 py-3 font-semibold">Flags</th>
                <th scope="col" className="px-4 py-3 font-semibold">Updated</th>
                <th scope="col" className="px-4 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className={`divide-y divide-border ${loading ? "opacity-60" : ""}`} aria-busy={loading || undefined}>
              {items.map((service) => (
                <tr key={service.id} className="align-top">
                  <td className="px-4 py-3">
                    <p className="font-medium text-foreground">{service.name}</p>
                    <p className="text-xs text-muted-foreground">/{service.slug}</p>
                  </td>
                  <td className="px-4 py-3">
                    <Badge size="sm" tone="teal">
                      {SERVICE_CATEGORY_LABELS[service.category] ?? service.category}
                    </Badge>
                  </td>
                  <td className="max-w-80 px-4 py-3 text-xs leading-relaxed text-ink-soft">{service.description}</td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      <BoolBadge value={service.active} trueLabel="Active" falseLabel="Inactive" trueTone="green" falseTone="red" />
                      {service.isDemo ? (
                        <Badge size="sm" tone="amber">
                          Demo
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
                      aria-label={`Edit ${service.name}`}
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
      onSaved(mode === "create" ? "Service created." : "Service updated.");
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
      title={mode === "create" ? "Add service" : `Edit ${service?.name ?? "service"}`}
      description={
        mode === "create"
          ? "New services get a slug automatically from the name and become available to pricing records right away."
          : "The slug stays the same so existing links and price records keep working."
      }
      onClose={onCancel}
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {formError ? (
          <Callout tone="error" title="Could not save the service">
            <p>{formError}</p>
          </Callout>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name" required error={errors.name?.[0]}>
            {(control) => (
              <Input {...control} value={name} onChange={(event) => setName(event.target.value)} maxLength={100} placeholder="e.g. ECG test" />
            )}
          </Field>
          <Field label="Category" required error={errors.category?.[0]}>
            {(control) => (
              <Select {...control} value={category} onChange={(event) => setCategory(event.target.value as ServiceCategory)}>
                {SERVICE_CATEGORIES.map((option) => (
                  <option key={option} value={option}>
                    {SERVICE_CATEGORY_LABELS[option]}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Description" required error={errors.description?.[0]} className="sm:col-span-2">
            {(control) => (
              <Textarea {...control} value={description} onChange={(event) => setDescription(event.target.value)} rows={3} maxLength={800} />
            )}
          </Field>
        </div>

        <Checkbox
          checked={isDemo}
          onChange={(event) => setIsDemo(event.target.checked)}
          label="Synthetic demo service"
        />

        <FormActions
          saving={saving}
          onCancel={onCancel}
          submitLabel={mode === "create" ? "Create service" : "Save changes"}
          icon={mode === "create" ? Plus : undefined}
        />
      </form>
    </AdminEditor>
  );
}
