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
import type { AdminStats } from "@swasthya/shared";
import { Button } from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import { LoadingState } from "@/components/ui/primitives";
import { api, errorMessage } from "@/lib/api";
import { AdminErrorCallout, type AdminTab } from "./admin-shared";

interface StatCard {
  label: string;
  value: string;
  hint: string;
  icon: LucideIcon;
}

const QUICK_ACTIONS: Array<{ tab: AdminTab; label: string; description: string }> = [
  {
    tab: "providers",
    label: "Providers",
    description: "Add a listing, change its specialties, verify or deactivate it.",
  },
  {
    tab: "pricing",
    label: "Price records",
    description: "Create or update indicative ranges, confidence, source and validity dates.",
  },
  {
    tab: "services",
    label: "Services",
    description: "Maintain the treatments, tests and follow-ups used across the app.",
  },
  {
    tab: "sources",
    label: "Data sources",
    description: "Describe where prices come from and when they were last verified.",
  },
  {
    tab: "audit",
    label: "Audit trail",
    description: "Review every recorded admin change with before/after snapshots.",
  },
];

export function OverviewPanel({ onNavigate }: { onNavigate: (tab: AdminTab) => void }) {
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
    return <LoadingState label="Loading directory statistics…" />;
  }

  if (error || !stats) {
    return (
      <AdminErrorCallout
        title="Could not load directory statistics"
        message={error ?? "No statistics were returned."}
        onRetry={() => setNonce((value) => value + 1)}
      />
    );
  }

  const cards: StatCard[] = [
    {
      label: "Providers",
      value: `${stats.activeProviders} / ${stats.providers}`,
      hint: "active / total listings",
      icon: Building2,
    },
    {
      label: "Services",
      value: String(stats.services),
      hint: "treatments, tests and follow-ups",
      icon: ListChecks,
    },
    {
      label: "Price records",
      value: `${stats.activePricingRecords} / ${stats.pricingRecords}`,
      hint: "active / total records",
      icon: IndianRupee,
    },
    {
      label: "Data sources",
      value: String(stats.sources),
      hint: "each with a publisher and verification date",
      icon: Database,
    },
    {
      label: "Patient accounts",
      value: String(stats.patients),
      hint: "registered patient logins",
      icon: Users,
    },
    {
      label: "Care plans",
      value: String(stats.carePlans),
      hint: "private plans across all accounts",
      icon: ClipboardList,
    },
    {
      label: "Audit events",
      value: String(stats.auditEvents),
      hint: "recorded changes to the dataset",
      icon: History,
    },
  ];

  return (
    <div className="space-y-6">
      {loading ? <LoadingState label="Refreshing statistics…" className="py-2" /> : null}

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
          Jump to a section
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
                  <span className="block text-sm font-semibold text-foreground">{action.label}</span>
                  <span className="mt-0.5 block text-xs leading-relaxed text-ink-soft">{action.description}</span>
                </span>
                <ArrowRight className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
        <div className="pt-1">
          <Button variant="ghost" size="sm" onClick={() => setNonce((value) => value + 1)}>
            Refresh statistics
          </Button>
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <Callout tone="info" title="Every change is written to the audit trail" role="note">
          <p>
            Creating or updating a provider, service, data source or price record stores a before/after
            snapshot with your admin account as the actor. If an admin account is deleted later, the audit
            event is kept with the actor cleared.
          </p>
        </Callout>
        <Callout tone="warning" title="This is a demonstration dataset" role="note">
          <p>
            Providers, tariffs and sources are synthetic. Public pages label demo records, and the cost
            estimator only uses active records whose validity dates cover today. Deactivating a record
            removes it from estimates right away.
          </p>
        </Callout>
      </div>
    </div>
  );
}
