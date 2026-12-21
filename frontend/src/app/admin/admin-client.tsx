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
import { useLanguage } from "@/lib/language-context";
import { cn } from "@/lib/utils";
import type { AdminTab } from "./admin-shared";
import { AuditPanel } from "./audit-panel";
import { OverviewPanel } from "./overview-panel";
import { PricingPanel } from "./pricing-panel";
import { ProvidersPanel } from "./providers-panel";
import { ServicesPanel } from "./services-panel";
import { SourcesPanel } from "./sources-panel";
import { SubmissionsPanel } from "./submissions-panel";

const TAB_KEYS: Array<{ key: AdminTab; en: string; hi: string; icon: LucideIcon }> = [
  { key: "overview", en: "Overview", hi: "सारांश", icon: LayoutDashboard },
  { key: "providers", en: "Providers", hi: "अस्पताल", icon: Building2 },
  { key: "services", en: "Services", hi: "सेवाएँ", icon: ListChecks },
  { key: "sources", en: "Data sources", hi: "डेटा स्रोत", icon: Database },
  { key: "pricing", en: "Pricing", hi: "दरें", icon: IndianRupee },
  { key: "submissions", en: "Price trust queue", hi: "दर समीक्षा कतार", icon: Scale },
  { key: "audit", en: "Audit trail", hi: "ऑडिट ट्रेल", icon: History },
];

export function AdminClient() {
  const { L } = useLanguage();
  return (
    <div className="page-shell space-y-7">
      <PageHeader
        eyebrow={L("Admin console", "एडमिन कंसोल")}
        title={L("Provider directory & audit trail", "अस्पताल निर्देशिका और ऑडिट ट्रेल")}
        description={L(
          "Manage verified directory records and source-backed pricing. Every change is validated on the server, audited, and reflected in user-facing pages.",
          "सत्यापित निर्देशिका रिकॉर्ड और स्रोत-आधारित दरों का प्रबंधन करें। हर बदलाव सर्वर पर जांचा जाता है और ऑडिट ट्रेल में दर्ज होता है।",
        )}
        actions={<Badge tone="green">{L("Protected · admin only", "सुरक्षित · केवल एडमिन")}</Badge>}
      />

      <Callout tone="info" title={L("Source-backed records only", "केवल स्रोत-आधारित रिकॉर्ड")}>
        <p>
          {L(
            "OpenStreetMap imports are community-mapped location records, not clinical verification. Add a price only when its source and effective dates are known; never enter a guessed tariff.",
            "OpenStreetMap डेटा केवल स्थान रिकॉर्ड है, क्लिनिकल सत्यापन नहीं। कोई दर तभी जोड़ें जब उसका स्रोत और लागू होने की तारीख ज्ञात हो; अनुमानित दर कभी न डालें।",
          )}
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
  const { L } = useLanguage();
  const [tab, setTab] = useState<AdminTab>("overview");

  const handleTabKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const index = TAB_KEYS.findIndex((item) => item.key === tab);
    let nextIndex: number | null = null;
    if (event.key === "ArrowRight") nextIndex = (index + 1) % TAB_KEYS.length;
    else if (event.key === "ArrowLeft") nextIndex = (index - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    else if (event.key === "Home") nextIndex = 0;
    else if (event.key === "End") nextIndex = TAB_KEYS.length - 1;
    if (nextIndex === null) return;
    event.preventDefault();
    const nextKey = TAB_KEYS[nextIndex]!.key;
    setTab(nextKey);
    document.getElementById(`admin-tab-${nextKey}`)?.focus();
  };

  return (
    <div className="space-y-4">
      <div
        role="tablist"
        aria-label={L("Admin sections", "एडमिन अनुभाग")}
        onKeyDown={handleTabKeyDown}
        className="flex gap-1 overflow-x-auto rounded-2xl border border-border bg-muted p-1"
      >
        {TAB_KEYS.map((item) => {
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
              {L(item.en, item.hi)}
            </button>
          );
        })}
      </div>

      <p className="text-xs text-muted-foreground">
        {L("Signed in as", "साइन इन खाता:")}{" "}
        <strong className="font-medium text-ink-soft">{user?.fullName}</strong> ({user?.email}) ·{" "}
        {L("Administrator", "एडमिनिस्ट्रेटर")}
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
