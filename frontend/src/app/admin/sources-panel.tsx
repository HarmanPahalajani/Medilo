"use client";

import { ExternalLink, Pencil, Plus } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import type { AdminSource, SourceType } from "@swasthya/shared";
import { SOURCE_TYPES, SOURCE_TYPE_LABELS } from "@swasthya/shared";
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
  FormActions,
  Notice,
  TableRegion,
} from "./admin-shared";

type EditorState = { mode: "create" } | { mode: "edit"; source: AdminSource } | null;

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function SourcesPanel() {
  const [items, setItems] = useState<AdminSource[]>([]);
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
      .get<AdminSource[]>("/admin/sources")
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
        <p className="text-sm leading-relaxed text-ink-soft">
          Every indicative price points to a data source with a publisher, type and review date. Be
          honest in the description about how reliable the source is.
        </p>
        <Button
          className="shrink-0 self-start sm:self-auto"
          onClick={() => {
            setEditor({ mode: "create" });
            setNotice(null);
          }}
        >
          <Plus aria-hidden="true" />
          Add source
        </Button>
      </div>

      <Notice message={notice} />

      {editor?.mode === "create" ? (
        <SourceForm key="create" mode="create" onSaved={handleSaved} onCancel={() => setEditor(null)} />
      ) : null}
      {editor?.mode === "edit" ? (
        <SourceForm
          key={editor.source.id}
          mode="edit"
          source={editor.source}
          onSaved={handleSaved}
          onCancel={() => setEditor(null)}
        />
      ) : null}

      {error ? (
        <AdminErrorCallout
          title="Could not load data sources"
          message={error}
          onRetry={() => setNonce((value) => value + 1)}
        />
      ) : loading && items.length === 0 ? (
        <LoadingState label="Loading data sources…" />
      ) : items.length === 0 ? (
        <div className="surface-card px-6 py-10 text-center text-sm text-muted-foreground">
          No data sources yet. Add one before creating price records.
        </div>
      ) : (
        <TableRegion label="Data sources table">
          <table className="w-full min-w-[860px] border-collapse text-left text-sm">
            <thead className="bg-muted text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th scope="col" className="px-4 py-3 font-semibold">Source</th>
                <th scope="col" className="px-4 py-3 font-semibold">Type</th>
                <th scope="col" className="px-4 py-3 font-semibold">Description</th>
                <th scope="col" className="px-4 py-3 font-semibold">Source date</th>
                <th scope="col" className="px-4 py-3 font-semibold">Flags</th>
                <th scope="col" className="px-4 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className={`divide-y divide-border ${loading ? "opacity-60" : ""}`} aria-busy={loading || undefined}>
              {items.map((source) => (
                <tr key={source.id} className="align-top">
                  <td className="px-4 py-3">
                    <p className="font-medium text-foreground">{source.name}</p>
                    <p className="text-xs text-muted-foreground">{source.publisher}</p>
                    {source.url ? (
                      <a
                        href={source.url}
                        target="_blank"
                        rel="noopener noreferrer nofollow"
                        className="mt-0.5 inline-flex items-center gap-1 break-all text-xs font-medium text-primary underline-offset-2 hover:underline"
                      >
                        {source.url.replace(/^https?:\/\//, "")}
                        <ExternalLink className="size-3 shrink-0" aria-hidden="true" />
                      </a>
                    ) : null}
                  </td>
                  <td className="px-4 py-3">
                    <Badge size="sm" tone="teal">
                      {SOURCE_TYPE_LABELS[source.type] ?? source.type}
                    </Badge>
                  </td>
                  <td className="max-w-80 px-4 py-3 text-xs leading-relaxed text-ink-soft">{source.description}</td>
                  <td className="px-4 py-3 text-xs text-ink-soft">{formatDate(source.lastVerifiedAt)}</td>
                  <td className="px-4 py-3">
                    {source.isDemo ? (
                      <Badge size="sm" tone="amber">
                        Demo source
                      </Badge>
                    ) : (
                      <Badge size="sm" tone="neutral">
                        Non-demo
                      </Badge>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setEditor({ mode: "edit", source });
                        setNotice(null);
                      }}
                      aria-label={`Edit ${source.name}`}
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

function SourceForm({
  mode,
  source,
  onSaved,
  onCancel,
}: {
  mode: "create" | "edit";
  source?: AdminSource;
  onSaved: (message: string) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(source?.name ?? "");
  const [publisher, setPublisher] = useState(source?.publisher ?? "");
  const [url, setUrl] = useState(source?.url ?? "");
  const [type, setType] = useState<SourceType>(source?.type ?? "synthetic_demo");
  const [description, setDescription] = useState(source?.description ?? "");
  const [lastVerifiedAt, setLastVerifiedAt] = useState(
    source ? source.lastVerifiedAt.slice(0, 10) : todayIso(),
  );
  const [isDemo, setIsDemo] = useState(source?.isDemo ?? true);
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    const payload: Record<string, unknown> = {
      name: name.trim(),
      publisher: publisher.trim(),
      type,
      description: description.trim(),
      isDemo,
    };
    if (url.trim()) payload.url = url.trim();
    if (lastVerifiedAt) payload.lastVerifiedAt = lastVerifiedAt;

    setSaving(true);
    try {
      if (mode === "create") {
        await api.post<AdminSource>("/admin/sources", payload);
      } else if (source) {
        await api.patch<AdminSource>(`/admin/sources/${source.id}`, payload);
      }
      onSaved(mode === "create" ? "Data source created." : "Data source updated.");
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
      title={mode === "create" ? "Add data source" : `Edit ${source?.name ?? "source"}`}
      description={
        mode === "create"
          ? "Describe where prices come from and how far they can be trusted. Leave the URL blank if there is no public link."
          : "Leave the URL blank to keep the current link unchanged. Updating this date refreshes linked price records."
      }
      onClose={onCancel}
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {formError ? (
          <Callout tone="error" title="Could not save the data source">
            <p>{formError}</p>
          </Callout>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name" required error={errors.name?.[0]}>
            {(control) => (
              <Input {...control} value={name} onChange={(event) => setName(event.target.value)} maxLength={120} placeholder="e.g. Demo city tariff sheet 2026" />
            )}
          </Field>
          <Field label="Publisher" required error={errors.publisher?.[0]}>
            {(control) => (
              <Input {...control} value={publisher} onChange={(event) => setPublisher(event.target.value)} maxLength={120} placeholder="e.g. Swasthya Setu demo team" />
            )}
          </Field>
          <Field label="URL" optionalLabel error={errors.url?.[0]}>
            {(control) => (
              <Input {...control} type="url" value={url} onChange={(event) => setUrl(event.target.value)} maxLength={300} placeholder="https://example.invalid/tariff" />
            )}
          </Field>
          <Field label="Source type" required error={errors.type?.[0]}>
            {(control) => (
              <Select {...control} value={type} onChange={(event) => setType(event.target.value as SourceType)}>
                {SOURCE_TYPES.map((option) => (
                  <option key={option} value={option}>
                    {SOURCE_TYPE_LABELS[option]}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field
            label={isDemo ? "Demo data date" : "Last verified"}
            error={errors.lastVerifiedAt?.[0]}
            hint={
              isDemo
                ? "The date this synthetic dataset was last reviewed."
                : "The date someone last checked that this source is still accurate."
            }
          >
            {(control) => (
              <Input
                {...control}
                type="date"
                value={lastVerifiedAt}
                max="2100-12-31"
                onChange={(event) => setLastVerifiedAt(event.target.value)}
              />
            )}
          </Field>
          <div className="flex items-end pb-1">
            <Checkbox
              checked={isDemo}
              onChange={(event) => setIsDemo(event.target.checked)}
              label="Synthetic demo source (not a real dataset)"
            />
          </div>
          <Field label="Description" required error={errors.description?.[0]} className="sm:col-span-2">
            {(control) => (
              <Textarea
                {...control}
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                rows={3}
                maxLength={800}
                placeholder="What the source contains and its limitations."
              />
            )}
          </Field>
        </div>

        <FormActions
          saving={saving}
          onCancel={onCancel}
          submitLabel={mode === "create" ? "Create source" : "Save changes"}
          icon={mode === "create" ? Plus : undefined}
        />
      </form>
    </AdminEditor>
  );
}
