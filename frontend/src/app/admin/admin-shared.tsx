"use client";

import { ChevronLeft, ChevronRight, X, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import type { PaginationMeta } from "@medilo/shared";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import { useLanguage } from "@/lib/language-context";

export type AdminTab =
  | "overview"
  | "providers"
  | "services"
  | "sources"
  | "pricing"
  | "submissions"
  | "audit";

export function Pagination({
  meta,
  onPage,
  disabled = false,
  label,
}: {
  meta: PaginationMeta | null;
  onPage: (page: number) => void;
  disabled?: boolean;
  label?: string;
}) {
  const { L, lang } = useLanguage();
  if (!meta || meta.totalPages <= 1) return null;
  const from = (meta.page - 1) * meta.pageSize + 1;
  const to = Math.min(meta.page * meta.pageSize, meta.total);
  return (
    <nav aria-label={label ?? L("Results pages", "परिणाम पृष्ठ")} className="flex flex-wrap items-center justify-between gap-3 pt-1">
      <p className="text-sm text-muted-foreground">
        {lang === "hi"
          ? `${meta.total} में से ${from}–${to} दिखा रहे हैं`
          : `Showing ${from}–${to} of ${meta.total}`}
      </p>
      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() => onPage(meta.page - 1)}
          disabled={disabled || meta.page <= 1}
        >
          <ChevronLeft aria-hidden="true" />
          {L("Previous", "पिछला")}
        </Button>
        <span className="px-1 text-sm text-muted-foreground" aria-live="polite">
          {lang === "hi" ? (
            <>
              पृष्ठ <strong className="font-semibold text-foreground">{meta.page}</strong> / {meta.totalPages}
            </>
          ) : (
            <>
              Page <strong className="font-semibold text-foreground">{meta.page}</strong> of {meta.totalPages}
            </>
          )}
        </span>
        <Button
          variant="outline"
          size="sm"
          onClick={() => onPage(meta.page + 1)}
          disabled={disabled || meta.page >= meta.totalPages}
        >
          {L("Next", "अगला")}
          <ChevronRight aria-hidden="true" />
        </Button>
      </div>
    </nav>
  );
}

export function TableRegion({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div
      role="region"
      aria-label={label}
      tabIndex={0}
      className="overflow-x-auto rounded-xl border border-border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      {children}
    </div>
  );
}

export function AdminEditor({
  title,
  description,
  onClose,
  children,
}: {
  title: string;
  description?: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const { L } = useLanguage();
  return (
    <section className="surface-card space-y-4 border-primary/25 p-5 sm:p-6" aria-label={title}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold">{title}</h3>
          {description ? <p className="mt-1 text-sm leading-relaxed text-ink-soft">{description}</p> : null}
        </div>
        <Button variant="ghost" size="sm" onClick={onClose} aria-label={L("Close editor", "संपादक बंद करें")}>
          <X aria-hidden="true" />
          {L("Close", "बंद करें")}
        </Button>
      </div>
      {children}
    </section>
  );
}

export function BoolBadge({
  value,
  trueLabel,
  falseLabel,
  trueTone = "green",
  falseTone = "neutral",
}: {
  value: boolean;
  trueLabel?: string;
  falseLabel?: string;
  trueTone?: BadgeTone;
  falseTone?: BadgeTone;
}) {
  const { L } = useLanguage();
  return (
    <Badge size="sm" tone={value ? trueTone : falseTone}>
      {value ? (trueLabel ?? L("Yes", "हाँ")) : (falseLabel ?? L("No", "नहीं"))}
    </Badge>
  );
}

export function FormActions({
  saving,
  onCancel,
  submitLabel,
  savingLabel,
  icon: Icon,
}: {
  saving: boolean;
  onCancel: () => void;
  submitLabel: string;
  savingLabel?: string;
  icon?: LucideIcon;
}) {
  const { L } = useLanguage();
  return (
    <div className="flex flex-wrap justify-end gap-2">
      <Button variant="ghost" onClick={onCancel} disabled={saving}>
        {L("Cancel", "रद्द करें")}
      </Button>
      <Button type="submit" loading={saving}>
        {saving ? null : Icon ? <Icon aria-hidden="true" /> : null}
        {saving ? (savingLabel ?? L("Saving…", "सहेजा जा रहा है…")) : submitLabel}
      </Button>
    </div>
  );
}

export function Notice({
  message,
  tone = "success",
}: {
  message: string | null;
  tone?: "success" | "info";
}) {
  if (!message) return null;
  return (
    <Callout tone={tone} role="status" title={message} className="py-3" />
  );
}

export function AdminErrorCallout({
  title,
  message,
  onRetry,
}: {
  title: string;
  message: string;
  onRetry: () => void;
}) {
  const { L } = useLanguage();
  return (
    <Callout tone="error" title={title}>
      <p>{message}</p>
      <Button variant="outline" size="sm" className="mt-1 self-start" onClick={onRetry}>
        {L("Try again", "पुनः प्रयास करें")}
      </Button>
    </Callout>
  );
}
