"use client";

import { AlertTriangle, Check, CheckCircle2, Flag, ShieldAlert, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import {
  ROOM_CATEGORY_LABELS,
  type CommunitySubmissionDto,
  type SubmissionStatus,
} from "@medilo/shared";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { LoadingState } from "@/components/ui/primitives";
import { api, errorMessage, isAbortError } from "@/lib/api";
import { formatDateTime, formatInr } from "@/lib/format";
import { AdminErrorCallout, Notice } from "./admin-shared";

const STATUS_BADGE: Record<SubmissionStatus, { label: string; tone: "amber" | "green" | "red" }> = {
  pending: { label: "Pending review", tone: "amber" },
  flagged_outlier: { label: "Flagged outlier", tone: "red" },
  approved: { label: "Approved", tone: "green" },
  rejected: { label: "Rejected", tone: "red" },
};

export function SubmissionsPanel() {
  const [statusFilter, setStatusFilter] = useState<"" | SubmissionStatus>("");
  const [items, setItems] = useState<CommunitySubmissionDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [notesById, setNotesById] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);

  const load = useCallback(
    (signal?: AbortSignal) => {
      setLoading(true);
      setError(null);
      api
        .get<CommunitySubmissionDto[]>(
          "/admin/submissions",
          { status: statusFilter || undefined },
          signal,
        )
        .then((res) => setItems(res.data))
        .catch((cause) => {
          if (isAbortError(cause)) return;
          setError(errorMessage(cause));
        })
        .finally(() => {
          if (!signal?.aborted) setLoading(false);
        });
    },
    [statusFilter],
  );

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [load, nonce]);

  const moderate = async (
    id: string,
    status: "approved" | "flagged_outlier" | "rejected",
  ) => {
    setBusyId(id);
    setNotice(null);
    setError(null);
    try {
      const moderationNote = notesById[id]?.trim() || undefined;
      await api.patch<CommunitySubmissionDto>(`/admin/submissions/${id}/moderate`, {
        status,
        moderationNote,
      });
      setNotice(`Submission marked ${status.replace("_", " ")} and recorded in audit trail.`);
      load();
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <Field label="Filter queue by status" className="w-full sm:max-w-xs">
          {(control) => (
            <Select
              {...control}
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value as "" | SubmissionStatus)}
            >
              <option value="">All submissions</option>
              <option value="flagged_outlier">Flagged outliers</option>
              <option value="pending">Pending review</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
            </Select>
          )}
        </Field>
        <p className="max-w-xl text-sm leading-relaxed text-ink-soft">
          Community-submitted bill figures are automatically scored with modified MAD &amp; IQR
          outlier detection. Every moderation action writes an immutable entry to the audit trail.
        </p>
      </div>

      <Notice message={notice} />

      {error ? (
        <AdminErrorCallout
          title="Could not load price trust queue"
          message={error}
          onRetry={() => setNonce((n) => n + 1)}
        />
      ) : loading && items.length === 0 ? (
        <LoadingState label="Loading community submissions…" />
      ) : items.length === 0 ? (
        <div className="surface-card flex flex-col items-center gap-2 px-6 py-10 text-center text-sm text-muted-foreground">
          <CheckCircle2 className="size-6 text-primary" aria-hidden="true" />
          No community price submissions match this filter right now.
        </div>
      ) : (
        <ul className="space-y-3">
          {items.map((item) => {
            const badge = STATUS_BADGE[item.status];
            return (
              <li key={item.id} className="surface-card space-y-3 p-4 sm:p-5">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-sans text-base font-semibold text-foreground">
                        {item.serviceName} — {item.providerName}
                      </h3>
                      <Badge tone={badge.tone} size="sm">
                        {badge.label}
                      </Badge>
                      {item.iqrOutlier ? (
                        <Badge tone="red" size="sm">
                          <ShieldAlert className="size-3" aria-hidden="true" />
                          IQR/MAD outlier
                        </Badge>
                      ) : null}
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {item.city}
                      {item.roomCategory ? ` · ${ROOM_CATEGORY_LABELS[item.roomCategory]}` : ""} ·
                      Submitted {formatDateTime(item.createdAt)}
                      {item.outlierScoreMad !== null ? ` · MAD z=${item.outlierScoreMad}` : ""}
                    </p>
                  </div>

                  <p className="tabular text-xl font-semibold text-foreground">
                    {formatInr(item.reportedTotalInr)}
                  </p>
                </div>

                {item.iqrOutlier || item.status === "flagged_outlier" ? (
                  <p className="flex items-start gap-2 rounded-lg border border-border bg-muted/60 px-3 py-2 text-xs text-ink-soft">
                    <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-700" aria-hidden="true" />
                    <span>
                      Statistical anomaly detected compared to active city benchmarks
                      {item.outlierScoreMad !== null ? ` (MAD score ${item.outlierScoreMad})` : ""}.
                    </span>
                  </p>
                ) : null}

                {item.moderationNote ? (
                  <p className="rounded-lg bg-muted/40 px-3 py-2 text-xs text-ink-soft">
                    Moderation note: {item.moderationNote}
                  </p>
                ) : null}

                <div className="flex flex-col gap-2 border-t border-border pt-3 sm:flex-row sm:items-center">
                  <Input
                    aria-label="Moderation note"
                    placeholder="Optional moderation note (logged to audit trail)"
                    value={notesById[item.id] ?? ""}
                    onChange={(event) =>
                      setNotesById((prev) => ({ ...prev, [item.id]: event.target.value }))
                    }
                    className="sm:flex-1"
                  />
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      size="sm"
                      loading={busyId === item.id}
                      onClick={() => void moderate(item.id, "approved")}
                    >
                      <Check className="size-4" aria-hidden="true" />
                      Approve
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={busyId === item.id}
                      onClick={() => void moderate(item.id, "flagged_outlier")}
                    >
                      <Flag className="size-4" aria-hidden="true" />
                      Flag outlier
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={busyId === item.id}
                      onClick={() => void moderate(item.id, "rejected")}
                    >
                      <X className="size-4" aria-hidden="true" />
                      Reject
                    </Button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
