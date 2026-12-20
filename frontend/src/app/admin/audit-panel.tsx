"use client";

import { History } from "lucide-react";
import { useEffect, useState } from "react";
import type { AuditEventDto, PaginationMeta } from "@swasthya/shared";
import { Badge } from "@/components/ui/badge";
import { Field, Select } from "@/components/ui/field";
import { LoadingState } from "@/components/ui/primitives";
import { api, errorMessage, isAbortError } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { AdminErrorCallout, Pagination } from "./admin-shared";

const PAGE_SIZE = 15;

const ENTITY_OPTIONS = [
  { value: "", label: "All entity types" },
  { value: "provider", label: "Providers" },
  { value: "service", label: "Services" },
  { value: "source", label: "Data sources" },
  { value: "pricing", label: "Price records" },
  { value: "dataset", label: "Dataset (seed)" },
];

const ACTION_LABELS: Record<string, string> = {
  "provider.create": "Provider created",
  "provider.update": "Provider updated",
  "service.create": "Service created",
  "service.update": "Service updated",
  "source.create": "Data source created",
  "source.update": "Data source updated",
  "pricing.create": "Price record created",
  "pricing.update": "Price record updated",
};

function actionTone(action: string): "green" | "amber" | "neutral" {
  if (action.endsWith(".create")) return "green";
  if (action.endsWith(".update")) return "amber";
  return "neutral";
}

function Snapshot({ value }: { value: unknown }) {
  if (value === null || value === undefined) {
    return <p className="text-xs italic text-muted-foreground">Not recorded</p>;
  }
  return (
    <pre className="max-h-72 overflow-auto rounded-lg border border-border bg-muted/60 p-3 text-xs leading-relaxed text-ink-soft">
      {JSON.stringify(value, null, 2)}
    </pre>
  );
}

export function AuditPanel() {
  const [entityType, setEntityType] = useState("");
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<AuditEventDto[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    api
      .get<AuditEventDto[]>(
        "/admin/audit",
        { entityType: entityType || undefined, page, pageSize: PAGE_SIZE },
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
  }, [entityType, page, nonce]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <Field label="Filter by entity type" className="w-full sm:max-w-xs">
          {(control) => (
            <Select
              {...control}
              value={entityType}
              onChange={(event) => {
                setEntityType(event.target.value);
                setPage(1);
              }}
            >
              {ENTITY_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <p className="max-w-xl text-sm leading-relaxed text-ink-soft">
          Newest first. Each entry shows who made the change and, where available, a before/after snapshot of
          the affected record.
        </p>
      </div>

      {error ? (
        <AdminErrorCallout
          title="Could not load the audit trail"
          message={error}
          onRetry={() => setNonce((value) => value + 1)}
        />
      ) : loading && items.length === 0 ? (
        <LoadingState label="Loading audit events…" />
      ) : items.length === 0 ? (
        <div className="surface-card flex flex-col items-center gap-2 px-6 py-10 text-center text-sm text-muted-foreground">
          <History className="size-6 text-primary" aria-hidden="true" />
          No audit events recorded for this filter yet. Create or update a record to see it here.
        </div>
      ) : (
        <>
          <ol className={`space-y-3 ${loading ? "opacity-60" : ""}`} aria-busy={loading || undefined}>
            {items.map((event) => {
              const hasSnapshot =
                (event.before !== null && event.before !== undefined) ||
                (event.after !== null && event.after !== undefined);
              return (
                <li key={event.id} className="surface-card p-4 sm:p-5">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge tone={actionTone(event.action)}>
                        {ACTION_LABELS[event.action] ?? event.action}
                      </Badge>
                      <Badge tone="outline" size="sm">
                        {event.entityType}
                      </Badge>
                      <code className="max-w-56 truncate rounded bg-muted px-1.5 py-0.5 text-[11px] text-ink-soft" title={event.entityId}>
                        {event.entityId}
                      </code>
                    </div>
                    <p className="shrink-0 text-xs text-muted-foreground">{formatDateTime(event.createdAt)}</p>
                  </div>

                  <p className="mt-2 text-sm text-ink-soft">
                    By{" "}
                    <strong className="font-medium text-foreground">
                      {event.actorName ?? "System / seed"}
                    </strong>
                    {event.actorUserId ? (
                      <span className="text-muted-foreground"> · actor {event.actorUserId.slice(0, 8)}…</span>
                    ) : null}
                  </p>

                  {hasSnapshot ? (
                    <details className="group mt-3">
                      <summary className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm text-sm font-semibold text-primary underline-offset-4 hover:underline">
                        {event.before ? "View before / after snapshot" : "View recorded snapshot"}
                      </summary>
                      <div className="mt-3 grid gap-3 lg:grid-cols-2">
                        <div>
                          <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                            Before
                          </p>
                          <Snapshot value={event.before} />
                        </div>
                        <div>
                          <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                            After
                          </p>
                          <Snapshot value={event.after} />
                        </div>
                      </div>
                    </details>
                  ) : (
                    <p className="mt-2 text-xs text-muted-foreground">No before/after snapshot was recorded for this event.</p>
                  )}
                </li>
              );
            })}
          </ol>
          <Pagination meta={meta} onPage={setPage} disabled={loading} label="Audit trail pages" />
        </>
      )}
    </div>
  );
}
