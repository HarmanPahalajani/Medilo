"use client";

import { ArrowUpRight, BadgeCheck, MapPin, Stethoscope } from "lucide-react";
import Link from "next/link";
import type { ProviderSummary } from "@medilo/shared";
import { PROVIDER_TYPE_LABELS } from "@medilo/shared";
import { Badge } from "@/components/ui/badge";
import { formatDateTime, formatInr, formatKm } from "@/lib/format";
import { useLanguage } from "@/lib/language-context";
import {
  localizeCity,
  localizeKm,
  localizeProviderType,
  localizeSpecialtyName,
  localizeState,
} from "@/lib/localize-data";

export function ProviderTypeBadge({ type }: { type: keyof typeof PROVIDER_TYPE_LABELS }) {
  const { lang } = useLanguage();
  return <Badge tone="teal">{localizeProviderType(type, lang)}</Badge>;
}

export function VerifiedBadge() {
  const { lang } = useLanguage();
  return (
    <Badge tone="green">
      <BadgeCheck aria-hidden="true" />
      {lang === "hi" ? "सत्यापित सूची" : "Verified listing"}
    </Badge>
  );
}

export function ProviderCard({ provider }: { provider: ProviderSummary }) {
  const { lang } = useLanguage();
  const hi = lang === "hi";
  const distance = localizeKm(formatKm(provider.distanceKm), lang);
  const extraSpecialties = provider.specialties.length - 3;
  const providerLocation = [
    provider.addressLine,
    localizeCity(provider.city, lang),
    localizeState(provider.state, lang),
    provider.pincode,
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <article className="surface-card group flex h-full flex-col p-5 transition-shadow hover:shadow-[var(--shadow-lift)] sm:p-6">
      <div className="flex flex-wrap items-center gap-1.5">
        <ProviderTypeBadge type={provider.type} />
        {provider.verified && !provider.isDemo ? <VerifiedBadge /> : null}
      </div>

      <h3 className="mt-3 font-sans text-lg font-semibold leading-snug text-foreground">
        <Link
          href={`/providers/${provider.slug}`}
          className="rounded-sm decoration-primary/40 underline-offset-4 hover:text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
          {provider.name}
        </Link>
      </h3>

      <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-ink-soft">{provider.description}</p>

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <MapPin className="size-4 shrink-0 text-primary" aria-hidden="true" />
          {providerLocation || (hi ? "सटीक मैप स्थान उपलब्ध" : "Exact map location available")}
        </span>
        {distance ? (
          <span className="inline-flex items-center gap-1 font-medium text-primary">{distance}</span>
        ) : null}
      </div>

      {provider.specialties.length > 0 ? (
        <div className="mt-3.5 flex flex-wrap gap-1.5">
          {provider.specialties.slice(0, 3).map((specialty) => (
            <Badge key={specialty.id} tone="outline">
              {localizeSpecialtyName(specialty.name, lang)}
            </Badge>
          ))}
          {extraSpecialties > 0 ? (
            <Badge tone="outline">{hi ? `+${extraSpecialties} और` : `+${extraSpecialties} more`}</Badge>
          ) : null}
        </div>
      ) : null}

      <p className="mt-2 text-xs text-muted-foreground">
        {hi ? "स्रोत: " : "Source: "}
        {provider.dataSource.url ? (
          <a
            href={provider.dataSource.url}
            target="_blank"
            rel="noreferrer"
            className="font-medium underline underline-offset-2"
          >
            {provider.dataSource.name}
          </a>
        ) : (
          provider.dataSource.name
        )}
        {provider.dataSource.updatedAt
          ? hi
            ? ` · मैप रिकॉर्ड अपडेट ${formatDateTime(provider.dataSource.updatedAt)}`
            : ` · Map record updated ${formatDateTime(provider.dataSource.updatedAt)}`
          : provider.dataSource.syncedAt
            ? hi
              ? ` · जांच ${formatDateTime(provider.dataSource.syncedAt)}`
              : ` · Checked ${formatDateTime(provider.dataSource.syncedAt)}`
            : ""}
      </p>

      <div className="mt-5 flex flex-1 flex-col justify-end">
        <div className="flex items-end justify-between gap-3 rounded-xl bg-muted px-3.5 py-3">
          <div>
            {provider.indicativeFrom !== null ? (
              <>
                <p className="text-xs font-semibold text-muted-foreground">
                  {hi ? "अनुमानित शुल्क शुरू" : "Indicative prices from"}
                </p>
                <p className="tabular text-lg font-semibold text-foreground">
                  {formatInr(provider.indicativeFrom)}
                  {provider.indicativeTo !== null && provider.indicativeTo > provider.indicativeFrom ? (
                    <span className="text-sm font-normal text-muted-foreground">
                      {" "}
                      – {formatInr(provider.indicativeTo)}
                    </span>
                  ) : null}
                </p>
                <p className="text-xs text-muted-foreground">
                  {hi
                    ? `${provider.pricingCount} सक्रिय शुल्क रिकॉर्ड`
                    : `${provider.pricingCount} active price record${provider.pricingCount === 1 ? "" : "s"}`}
                </p>
              </>
            ) : (
              <>
                <p className="text-xs font-semibold text-muted-foreground">
                  {hi ? "स्रोत-आधारित मूल्य" : "Source-backed pricing"}
                </p>
                <p className="text-sm text-ink-soft">
                  {hi ? "कोई सत्यापित दर दर्ज नहीं" : "No verified price data listed"}
                </p>
              </>
            )}
          </div>
          <Link
            href={`/providers/${provider.slug}`}
            className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-lg px-2 text-sm font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            aria-label={hi ? `${provider.name} का विवरण देखें` : `View details for ${provider.name}`}
          >
            {hi ? "विवरण" : "Details"}
            <ArrowUpRight className="size-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </article>
  );
}

export function SpecialtyList({ specialties }: { specialties: Array<{ id: string; name: string }> }) {
  const { lang } = useLanguage();
  if (specialties.length === 0) {
    return (
      <p className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
        <Stethoscope className="size-4" aria-hidden="true" />
        {lang === "hi" ? "कोई विशेषज्ञता सूचीबद्ध नहीं" : "No specialties listed"}
      </p>
    );
  }
  return (
    <div className="flex flex-wrap gap-1.5">
      {specialties.map((specialty) => (
        <Badge key={specialty.id} tone="outline">
          {localizeSpecialtyName(specialty.name, lang)}
        </Badge>
      ))}
    </div>
  );
}
