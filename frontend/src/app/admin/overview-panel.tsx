"use client";

import {
  ArrowRight,
  Building2,
  ClipboardList,
  Database,
  History,
  IndianRupee,
  ListChecks,
  Users,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useState } from "react";
import type { AdminStats } from "@medilo/shared";
import { Button } from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import { LoadingState } from "@/components/ui/primitives";
import { api, errorMessage } from "@/lib/api";
import { useLanguage } from "@/lib/language-context";
import { AdminErrorCallout, type AdminTab } from "./admin-shared";

interface StatCard {
  label: string;
  value: string;
  hint: string;
  icon: LucideIcon;
}

const QUICK_ACTIONS: Array<{ tab: AdminTab; en: string; hi: string; descEn: string; descHi: string }> = [
  {
    tab: "providers",
    en: "Providers",
    hi: "अस्पताल",
    descEn: "Add a listing, change its specialties, verify or deactivate it.",
    descHi: "नया अस्पताल जोड़ें, विशेषज्ञता बदलें, सत्यापित करें या निष्क्रिय करें।",
  },
  {
    tab: "pricing",
    en: "Price records",
    hi: "दर रिकॉर्ड",
    descEn: "Create or update indicative ranges, confidence, source and validity dates.",
    descHi: "अनुमानित दर सीमा, भरोसा स्तर, स्रोत और वैधता तिथियाँ अपडेट करें।",
  },
  {
    tab: "services",
    en: "Services",
    hi: "सेवाएँ",
    descEn: "Maintain the treatments, tests and follow-ups used across the app.",
    descHi: "ऐप में उपयोग होने वाले इलाज, जांच और फ़ॉलो-अप प्रबंधित करें।",
  },
  {
    tab: "sources",
    en: "Data sources",
    hi: "डेटा स्रोत",
    descEn: "Describe where prices come from and when they were last verified.",
    descHi: "बताएं कि दरें कहाँ से आती हैं और अंतिम बार कब जांची गईं।",
  },
  {
    tab: "audit",
    en: "Audit trail",
    hi: "ऑडिट ट्रेल",
    descEn: "Review every recorded admin change with before/after snapshots.",
    descHi: "पहले और बाद के स्नैपशॉट के साथ हर एडमिन बदलाव देखें।",
  },
];

export function OverviewPanel({ onNavigate }: { onNavigate: (tab: AdminTab) => void }) {
  const { L } = useLanguage();
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    api
      .get<AdminStats>("/admin/stats")
      .then((result) => {
        if (active) setStats(result.data);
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

  if (loading && !stats) {
    return <LoadingState label={L("Loading directory statistics…", "निर्देशिका आँकड़े लोड हो रहे हैं…")} />;
  }

  if (error || !stats) {
    return (
      <AdminErrorCallout
        title={L("Could not load directory statistics", "निर्देशिका आँकड़े लोड नहीं हो सके")}
        message={error ?? L("No statistics were returned.", "कोई आँकड़े प्राप्त नहीं हुए।")}
        onRetry={() => setNonce((value) => value + 1)}
      />
    );
  }

  const cards: StatCard[] = [
    {
      label: L("Providers", "अस्पताल"),
      value: `${stats.activeProviders} / ${stats.providers}`,
      hint: L("active / total listings", "सक्रिय / कुल सूचीबद्ध"),
      icon: Building2,
    },
    {
      label: L("Services", "सेवाएँ"),
      value: String(stats.services),
      hint: L("treatments, tests and follow-ups", "इलाज, जांच और फ़ॉलो-अप"),
      icon: ListChecks,
    },
    {
      label: L("Price records", "दर रिकॉर्ड"),
      value: `${stats.activePricingRecords} / ${stats.pricingRecords}`,
      hint: L("active / total records", "सक्रिय / कुल रिकॉर्ड"),
      icon: IndianRupee,
    },
    {
      label: L("Data sources", "डेटा स्रोत"),
      value: String(stats.sources),
      hint: L("each with a publisher and verification date", "प्रकाशक और सत्यापन तिथि सहित"),
      icon: Database,
    },
    {
      label: L("Patient accounts", "रोगी खाते"),
      value: String(stats.patients),
      hint: L("registered patient logins", "पंजीकृत उपयोगकर्ता खाते"),
      icon: Users,
    },
    {
      label: L("Care plans", "इलाज योजनाएं"),
      value: String(stats.carePlans),
      hint: L("private plans across all accounts", "सभी खातों में निजी योजनाएं"),
      icon: ClipboardList,
    },
    {
      label: L("Audit events", "ऑडिट घटनाएँ"),
      value: String(stats.auditEvents),
      hint: L("recorded changes to the dataset", "डेटासेट में दर्ज बदलाव"),
      icon: History,
    },
  ];

  return (
    <div className="space-y-6">
      {loading ? <LoadingState label={L("Refreshing statistics…", "आँकड़े ताज़ा किए जा रहे हैं…")} className="py-2" /> : null}

      <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className="surface-card p-5">
              <dt className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <span className="flex size-8 items-center justify-center rounded-lg bg-sage text-primary">
                  <Icon className="size-4" aria-hidden="true" />
                </span>
                {card.label}
              </dt>
              <dd className="tabular mt-3 text-3xl font-semibold text-foreground">{card.value}</dd>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{card.hint}</p>
            </div>
          );
        })}
      </dl>

      <section className="surface-card space-y-3 p-5 sm:p-6" aria-labelledby="admin-quick-actions">
        <h2 id="admin-quick-actions" className="font-sans text-base font-semibold">
          {L("Jump to a section", "किसी अनुभाग पर जाएं")}
        </h2>
        <ul className="grid gap-2.5 sm:grid-cols-2">
          {QUICK_ACTIONS.map((action) => (
            <li key={action.tab}>
              <button
                type="button"
                onClick={() => onNavigate(action.tab)}
                className="flex w-full items-start justify-between gap-3 rounded-xl border border-border bg-muted/30 px-4 py-3 text-left transition-colors hover:border-primary/30 hover:bg-sage focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span>
                  <span className="block text-sm font-semibold text-foreground">{L(action.en, action.hi)}</span>
                  <span className="mt-0.5 block text-xs leading-relaxed text-ink-soft">
                    {L(action.descEn, action.descHi)}
                  </span>
                </span>
                <ArrowRight className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
        <div className="pt-1">
          <Button variant="ghost" size="sm" onClick={() => setNonce((value) => value + 1)}>
            {L("Refresh statistics", "आँकड़े ताज़ा करें")}
          </Button>
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <Callout tone="info" title={L("Every change is written to the audit trail", "हर बदलाव ऑडिट ट्रेल में दर्ज होता है")} role="note">
          <p>
            {L(
              "Creating or updating a provider, service, data source or price record stores a before/after snapshot with your admin account as the actor. If an admin account is deleted later, the audit event is kept with the actor cleared.",
              "अस्पताल, सेवा, डेटा स्रोत या दर रिकॉर्ड बनाने या अपडेट करने पर पहले/बाद का स्नैपशॉट आपके एडमिन खाते के साथ सहेजा जाता है।",
            )}
          </p>
        </Callout>
        <Callout tone="warning" title={L("This is a demonstration dataset", "यह एक प्रदर्शन डेटासेट है")} role="note">
          <p>
            {L(
              "Providers, tariffs and sources are synthetic. Public pages label demo records, and the cost estimator only uses active records whose validity dates cover today. Deactivating a record removes it from estimates right away.",
              "अस्पताल, दरें और स्रोत सिंथेटिक हैं। खर्च अनुमानक केवल सक्रिय और आज के लिए वैध रिकॉर्ड का उपयोग करता है।",
            )}
          </p>
        </Callout>
      </div>
    </div>
  );
}
