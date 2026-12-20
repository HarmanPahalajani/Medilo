"use client";

import type { CommunitySubmissionDto } from "@medilo/shared";
import { AlertTriangle, Check, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { formatInr } from "@/lib/format";

export function SubmissionsPanel() {
  const [items, setItems] = useState<CommunitySubmissionDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<CommunitySubmissionDto[]>("/admin/submissions");
      setItems(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load moderation queue.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const moderate = async (id: string, status: "approved" | "rejected") => {
    try {
      await api.patch(`/admin/submissions/${id}/moderate`, {
        status,
        moderationNote: status === "approved" ? "Verified by admin" : "Rejected as outlier",
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Moderation update failed.");
    }
  };

  return (
    <section className="space-y-4 rounded-2xl border border-border bg-card p-6 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-semibold">
            Crowdsourced Price-Trust & IQR/MAD Outlier Queue
          </h2>
          <p className="text-xs text-muted-foreground">
            Submissions with MAD z-score &gt; 3.5 or outside 1.5×IQR fence are flagged automatically.
          </p>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={() => void load()}>
          Refresh
        </Button>
      </div>

      {error && <p className="text-sm text-destructive">{error}</p>}

      {loading ? (
        <p className="text-sm text-muted-foreground">Loading submissions...</p>
      ) : items.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No community price submissions in the queue yet.
        </p>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <div
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-background p-4 text-sm"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">{item.providerName}</span>
                  <span className="text-muted-foreground">· {item.serviceName}</span>
                  <Badge
                    tone={
                      item.status === "flagged_outlier"
                        ? "red"
                        : item.status === "approved"
                          ? "green"
                          : item.status === "rejected"
                            ? "neutral"
                            : "amber"
                    }
                  >
                    {item.status === "flagged_outlier" && <AlertTriangle aria-hidden="true" />}
                    {item.status.replace("_", " ")}
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground">
                  {item.city} · Reported: <strong>{formatInr(item.reportedTotalInr)}</strong>
                  {item.outlierScoreMad !== null ? ` · MAD score: ${item.outlierScoreMad}` : ""}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => void moderate(item.id, "approved")}
                >
                  <Check aria-hidden="true" />
                  Approve
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="danger-outline"
                  onClick={() => void moderate(item.id, "rejected")}
                >
                  <X aria-hidden="true" />
                  Reject
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
