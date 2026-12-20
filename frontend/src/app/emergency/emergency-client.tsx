"use client";

import type { EmergencyResponse } from "@medilo/shared";
import { AlertTriangle, MapPin, PhoneCall, ShieldAlert } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/primitives";
import { api } from "@/lib/api";
import { useLanguage } from "@/lib/language-context";

export function EmergencyClient() {
  const { lang } = useLanguage();
  const [city, setCity] = useState("");
  const [data, setData] = useState<EmergencyResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadEmergency = useCallback(async (params?: { city?: string; lat?: number; lng?: number }) => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<EmergencyResponse>("/emergency", {
        city: params?.city,
        lat: params?.lat,
        lng: params?.lng,
      });
      setData(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load emergency directory.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadEmergency();
  }, [loadEmergency]);

  const handleUseLocation = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        void loadEmergency({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      },
      () => {
        setError("Location permission denied. Enter your city to filter nearby hospitals.");
      },
    );
  };

  return (
    <div className="page-shell space-y-8 py-8">
      <PageHeader
        eyebrow={lang === "hi" ? "आपातकालीन सहायता" : "Emergency SOS"}
        title={
          lang === "hi"
            ? "तत्काल हेल्पलाइन (112 / 108) और नजदीकी अस्पताल"
            : "Emergency Helplines (112 / 108) & Nearby Hospitals"
        }
        description={
          lang === "hi"
            ? "गंभीर लक्षणों में तुरंत 112 या 108 पर कॉल करें। यह पृष्ठ ऑफ़लाइन भी बुनियादी हेल्पलाइन दिखाता है।"
            : "For life-threatening symptoms, call 112 or 108 immediately. Medilo does not perform triage or ambulance dispatch."
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {(data?.helplines ?? [
          { label: "National Emergency", labelHi: "राष्ट्रीय आपातकाल", number: "112", description: "All-in-one emergency" },
          { label: "Ambulance", labelHi: "एम्बुलेंस", number: "108", description: "Free emergency ambulance" },
          { label: "Maternal & Child", labelHi: "मातृ एवं शिशु", number: "102", description: "Pregnancy & newborn" },
          { label: "Health Helpline", labelHi: "स्वास्थ्य हेल्पलाइन", number: "104", description: "State medical advice" },
        ]).map((h) => (
          <section key={h.number} className="flex flex-col justify-between gap-3 rounded-2xl border border-destructive/30 bg-destructive/5 p-5 shadow-sm">
            <div>
              <Badge tone="red">{h.number}</Badge>
              <h2 className="mt-2 font-display text-lg font-semibold">
                {lang === "hi" ? h.labelHi : h.label}
              </h2>
              <p className="mt-1 text-xs text-muted-foreground">{h.description}</p>
            </div>
            <a
              href={`tel:${h.number}`}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-destructive px-4 text-sm font-medium text-destructive-foreground hover:bg-destructive/90"
            >
              <PhoneCall className="size-4" aria-hidden="true" />
              Call {h.number}
            </a>
          </section>
        ))}
      </div>

      {data && (
        <section className="space-y-3 rounded-2xl border border-amber-500/30 bg-amber-500/5 p-5 shadow-sm">
          <div className="flex items-center gap-2 font-semibold text-amber-900 dark:text-amber-200">
            <AlertTriangle className="size-5 shrink-0" aria-hidden="true" />
            <span>{lang === "hi" ? "तुरंत अस्पताल जाने के संकेत" : "Seek immediate emergency care if you notice:"}</span>
          </div>
          <ul className="grid gap-1.5 text-sm sm:grid-cols-2">
            {data.redFlagChecklist.map((flag) => (
              <li key={flag} className="flex items-start gap-2">
                <ShieldAlert className="mt-0.5 size-4 shrink-0 text-amber-700" aria-hidden="true" />
                <span>{flag}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="space-y-4 rounded-2xl border border-border bg-card p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-lg font-semibold">
            {lang === "hi" ? "नजदीकी अस्पताल निर्देशिका" : "Nearby Hospital Directory"}
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <input
              aria-label="Filter hospitals by city"
              placeholder="Filter city (e.g. Jaipur)"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="min-h-11 rounded-xl border border-border bg-background px-3 text-sm"
            />
            <Button type="button" variant="outline" onClick={() => void loadEmergency({ city })}>
              Search
            </Button>
            <Button type="button" variant="secondary" onClick={handleUseLocation}>
              <MapPin aria-hidden="true" />
              Use GPS
            </Button>
          </div>
        </div>

        {error && <p className="text-sm text-destructive">{error}</p>}
        {loading ? (
          <p className="text-sm text-muted-foreground">Loading nearby hospitals...</p>
        ) : !data || data.facilities.length === 0 ? (
          <p className="text-sm text-muted-foreground">No matching hospitals found. Call 112 or 108 directly.</p>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {data.facilities.map((f) => (
              <div key={f.id} className="flex flex-col justify-between gap-3 rounded-xl border border-border p-4">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <Link href={`/providers/${f.slug}`} className="font-semibold hover:underline">
                      {f.name}
                    </Link>
                    {f.distanceKm !== null && <Badge tone="outline">{f.distanceKm} km</Badge>}
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {f.addressLine}, {f.city}, {f.state}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href={`tel:${f.phone}`}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-border px-3 text-xs font-medium hover:bg-muted"
                  >
                    <PhoneCall className="size-3.5" aria-hidden="true" />
                    {f.phone}
                  </a>
                  <ButtonLink
                    href={`https://www.openstreetmap.org/directions?to=${f.latitude}%2C${f.longitude}`}
                    target="_blank"
                    rel="noreferrer"
                    variant="outline"
                    size="sm"
                  >
                    Directions (OSM)
                  </ButtonLink>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
