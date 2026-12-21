"use client";

import { History } from "lucide-react";
import { useEffect, useState } from "react";
import type { AuditEventDto, PaginationMeta } from "@medilo/shared";
import { Badge } from "@/components/ui/badge";
import { Field, Select } from "@/components/ui/field";
import { LoadingState } from "@/components/ui/primitives";
import { api, errorMessage, isAbortError } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { useLanguage } from "@/lib/language-context";
import { AdminErrorCallout, Pagination } from "./admin-shared";

const PAGE_SIZE = 15;

const ENTITY_OPTIONS = [
  { value: "", en: "All entity types", hi: "सभी प्रकार" },
  { value: "provider", en: "Providers", hi: "अस्पताल" },
  { value: "service", en: "Services", hi: "सेवाएँ" },
  { value: "source", en: "Data sources", hi: "डेटा स्रोत" },
  { value: "pricing", en: "Price records", hi: "दर रिकॉर्ड" },
  { value: "dataset", en: "Dataset (seed)", hi: "डेटासेट (सीड)" },
];

const ACTION_LABELS_EN: Record<string, string> = {
  "provider.create": "Provider created",
  "provider.update": "Provider updated",
  "service.create": "Service created",
  "service.update": "Service updated",
  "source.create": "Data source created",
  "source.update": "Data source updated",
  "pricing.create": "Price record created",
  "pricing.update": "Price record updated",
};

const ACTION_LABELS_HI: Record<string, string> = {
  "provider.create": "अस्पताल जोड़ा गया",
  "provider.update": "अस्पताल अपडेट हुआ",
  "service.create": "सेवा जोड़ी गई",
  "service.update": "सेवा अपडेट हुई",
  "source.create": "डेटा स्रोत जोड़ा गया",
  "source.update": "डेटा स्रोत अपडेट हुआ",
  "pricing.create": "दर रिकॉर्ड जोड़ा गया",
  "pricing.update": "दर रिकॉर्ड अपडेट हुआ",
};

function actionTone(action: string): "green" | "amber" | "neutral" {
  if (action.endsWith(".create")) return "green";
  if (action.endsWith(".update")) return "amber";
  return "neutral";
}

function Snapshot({ value }: { value: unknown }) {
  const { L } = useLanguage();
  if (value === null || value === undefined) {
    return <p className="text-xs italic text-muted-foreground">{L("Not recorded", "दर्ज नहीं")}</p>;
  }
  return (
    <pre className="max-h-72 overflow-auto rounded-lg border border-border bg-muted/60 p-3 text-xs leading-relaxed text-ink-soft">
      {JSON.stringify(value, null, 2)}
    </pre>
  );
}

export function AuditPanel() {
  const { L, lang } = useLanguage();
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
        <Field label={L("Filter by entity type", "प्रकार के अनुसार छानें")} className="w-full sm:max-w-xs">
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
                  {L(option.en, option.hi)}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <p className="max-w-xl text-sm leading-relaxed text-ink-soft">
          {L(
            "Newest first. Each entry shows who made the change and, where available, a before/after snapshot of the affected record.",
            "नवीनतम पहले। प्रत्येक प्रविष्टि दिखाती है कि बदलाव किसने किया और पहले/बाद का स्नैपशॉट।",
          )}
        </p>
      </div>

      {error ? (
        <AdminErrorCallout
          title={L("Could not load the audit trail", "ऑडिट ट्रेल लोड नहीं हो सका")}
          message={error}
          onRetry={() => setNonce((value) => value + 1)}
        />
      ) : loading && items.length === 0 ? (
        <LoadingState label={L("Loading audit events…", "ऑडिट घटनाएँ लोड हो रही हैं…")} />
      ) : items.length === 0 ? (
        <div className="surface-card flex flex-col items-center gap-2 px-6 py-10 text-center text-sm text-muted-foreground">
          <History className="size-6 text-primary" aria-hidden="true" />
          {L(
            "No audit events recorded for this filter yet. Create or update a record to see it here.",
            "इस फ़िल्टर के लिए अभी कोई ऑडिट घटना दर्ज नहीं है।",
          )}
        </div>
      ) : (
        <>
          <ol className={`space-y-3 ${loading ? "opacity-60" : ""}`} aria-busy={loading || undefined}>
            {items.map((event) => {
              const hasSnapshot =
                (event.before !== null && event.before !== undefined) ||
                (event.after !== null && event.after !== undefined);
              const actionLabel =
                (lang === "hi" ? ACTION_LABELS_HI[event.action] : ACTION_LABELS_EN[event.action]) ?? event.action;
              return (
                <li key={event.id} className="surface-card p-4 sm:p-5">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge tone={actionTone(event.action)}>{actionLabel}</Badge>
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
                    {L("By", "द्वारा")}{" "}
                    <strong className="font-medium text-foreground">
                      {event.actorName ?? L("System / seed", "सिस्टम / सीड")}
                    </strong>
                    {event.actorUserId ? (
                      <span className="text-muted-foreground">
                        {" "}
                        · {L("actor", "खाता")} {event.actorUserId.slice(0, 8)}…
                      </span>
                    ) : null}
                  </p>

                  {hasSnapshot ? (
                    <details className="group mt-3">
                      <summary className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm text-sm font-semibold text-primary underline-offset-4 hover:underline">
                        {event.before
                          ? L("View before / after snapshot", "पहले / बाद का स्नैपशॉट देखें")
                          : L("View recorded snapshot", "दर्ज स्नैपशॉट देखें")}
                      </summary>
                      <div className="mt-3 grid gap-3 lg:grid-cols-2">
                        <div>
                          <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                            {L("Before", "पहले")}
                          </p>
                          <Snapshot value={event.before} />
                        </div>
                        <div>
                          <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                            {L("After", "बाद में")}
                          </p>
                          <Snapshot value={event.after} />
                        </div>
                      </div>
                    </details>
                  ) : (
                    <p className="mt-2 text-xs text-muted-foreground">
                      {L(
                        "No before/after snapshot was recorded for this event.",
                        "इस घटना के लिए पहले/बाद का स्नैपशॉट दर्ज नहीं किया गया।",
                      )}
                    </p>
                  )}
                </li>
              );
            })}
          </ol>
          <Pagination meta={meta} onPage={setPage} disabled={loading} label={L("Audit trail pages", "ऑडिट ट्रेल पृष्ठ")} />
        </>
      )}
    </div>
  );
}
