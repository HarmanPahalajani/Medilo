"use client";

import {
  Building2,
  Database,
  History,
  IndianRupee,
  LayoutDashboard,
  ListChecks,
  Scale,
  type LucideIcon,
} from "lucide-react";
import { useState, type KeyboardEvent } from "react";
import { AuthGate } from "@/components/require-auth";
import { Badge } from "@/components/ui/badge";
import { Callout } from "@/components/ui/callout";
import { PageHeader } from "@/components/ui/primitives";
import { useAuth } from "@/lib/auth-context";
import { cn } from "@/lib/utils";
import type { AdminTab } from "./admin-shared";
import { AuditPanel } from "./audit-panel";
import { OverviewPanel } from "./overview-panel";
import { PricingPanel } from "./pricing-panel";
import { ProvidersPanel } from "./providers-panel";
import { ServicesPanel } from "./services-panel";
import { SourcesPanel } from "./sources-panel";
import { SubmissionsPanel } from "./submissions-panel";

const TABS: Array<{ key: AdminTab; label: string; icon: LucideIcon }> = [
  { key: "overview", label: "Overview", icon: LayoutDashboard },
  { key: "providers", label: "Providers", icon: Building2 },
  { key: "services", label: "Services", icon: ListChecks },
  { key: "sources", label: "Data sources", icon: Database },
  { key: "pricing", label: "Pricing", icon: IndianRupee },
  { key: "submissions", label: "Price trust queue", icon: Scale },
  { key: "audit", label: "Audit trail", icon: History },
];

export function AdminClient() {
  return (
    <div className="page-shell space-y-7">
      <PageHeader
        eyebrow="Admin console"
        title="Provider directory & audit trail"
        description="Manage verified directory records and source-backed pricing. Every change is validated on the server, audited, and reflected in user-facing pages."
        actions={<Badge tone="green">Protected · admin only</Badge>}
      />

      <Callout tone="info" title="Source-backed records only">
        <p>
          OpenStreetMap imports are community-mapped location records, not clinical verification. Add a
          price only when its source and effective dates are known; never enter a guessed tariff.
        </p>
      </Callout>

      <AuthGate adminOnly next="/admin">
        <AdminWorkspace />
      </AuthGate>
    </div>
  );
}

function AdminWorkspace() {
  const { user } = useAuth();
  const [tab, setTab] = useState<AdminTab>("overview");

  const handleTabKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const index = TABS.findIndex((item) => item.key === tab);
    let nextIndex: number | null = null;
    if (event.key === "ArrowRight") nextIndex = (index + 1) % TABS.length;
    else if (event.key === "ArrowLeft") nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === "Home") nextIndex = 0;
    else if (event.key === "End") nextIndex = TABS.length - 1;
    if (nextIndex === null) return;
    event.preventDefault();
    const nextKey = TABS[nextIndex]!.key;
    setTab(nextKey);
    document.getElementById(`admin-tab-${nextKey}`)?.focus();
  };

  return (
    <div className="space-y-4">
      <div
        role="tablist"
        aria-label="Admin sections"
        onKeyDown={handleTabKeyDown}
        className="flex gap-1 overflow-x-auto rounded-2xl border border-border bg-muted p-1"
      >
        {TABS.map((item) => {
          const selected = tab === item.key;
          const Icon = item.icon;
          return (
            <button
              key={item.key}
              id={`admin-tab-${item.key}`}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={`admin-panel-${item.key}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => setTab(item.key)}
              className={cn(
                "inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl px-3.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:px-4",
                selected ? "bg-card text-primary shadow-sm" : "text-ink-soft hover:text-foreground",
              )}
            >
              <Icon className="size-4" aria-hidden="true" />
              {item.label}
            </button>
          );
        })}
      </div>

      <p className="text-xs text-muted-foreground">
        Signed in as <strong className="font-medium text-ink-soft">{user?.fullName}</strong> ({user?.email}) ·
        Administrator
      </p>

      <div
        id={`admin-panel-${tab}`}
        role="tabpanel"
        aria-labelledby={`admin-tab-${tab}`}
        tabIndex={0}
        className="rounded-2xl focus:outline-none"
      >
        {tab === "overview" ? <OverviewPanel onNavigate={setTab} /> : null}
        {tab === "providers" ? <ProvidersPanel /> : null}
        {tab === "services" ? <ServicesPanel /> : null}
        {tab === "sources" ? <SourcesPanel /> : null}
        {tab === "pricing" ? <PricingPanel /> : null}
        {tab === "submissions" ? <SubmissionsPanel /> : null}
        {tab === "audit" ? <AuditPanel /> : null}
      </div>
    </div>
  );
}
