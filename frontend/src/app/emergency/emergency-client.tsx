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
import { localizeCity, localizeState } from "@/lib/localize-data";

const HELPLINE_DESC_HI: Record<string, string> = {
  "112": "सभी प्रकार की आपातकालीन सहायता",
  "108": "निःशुल्क आपातकालीन एम्बुलेंस",
  "102": "गर्भवती महिलाओं और नवजात के लिए",
  "104": "राज्य चिकित्सा परामर्श सेवा",
};

const RED_FLAG_HI: Record<string, string> = {
  "Severe chest pain, pressure, or pain spreading to arm/jaw":
    "सीने में तेज दर्द, दबाव या हाथ/जबड़े तक फैलता दर्द",
  "Difficulty breathing, gasping, or blue lips/face":
    "सांस लेने में तकलीफ़, हांफना या होंठ/चेहरा नीला पड़ना",
  "Sudden face drooping, arm weakness, or slurred speech (stroke signs)":
    "अचानक चेहरा झुकना, हाथ में कमजोरी या बोली लटपटाना (स्ट्रोक के लक्षण)",
  "Uncontrolled bleeding, severe trauma, or head injury":
    "बेकाबू रक्तस्राव, गंभीर दुर्घटना या सिर में चोट",
  "Loss of consciousness, seizures, or sudden confusion":
    "बेहोशी, दौरे पड़ना या अचानक भ्रम की स्थिति",
  "High fever with stiff neck, severe headache, or rash in a child":
    "बच्चे में तेज बुखार के साथ गर्दन में अकड़न, तेज सिरदर्द या चकत्ते",
  "Severe allergic swelling of face, tongue, or throat":
    "चेहरे, जीभ या गले में गंभीर एलर्जी की सूजन",
  "Pregnancy bleeding, severe abdominal pain, or reduced fetal movement":
    "गर्भावस्था में रक्तस्राव, तेज पेट दर्द या बच्चे की हलचल कम होना",
};

export function EmergencyClient() {
  const { lang } = useLanguage();
  const hi = lang === "hi";
  const [city, setCity] = useState("");
  const [data, setData] = useState<EmergencyResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadEmergency = useCallback(
    async (params?: { city?: string; lat?: number; lng?: number }) => {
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
        setError(
          err instanceof Error
            ? err.message
            : hi
              ? "आपातकालीन अस्पताल निर्देशिका लोड नहीं हो सकी।"
              : "Could not load emergency directory.",
        );
      } finally {
        setLoading(false);
      }
    },
    [hi],
  );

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
        setError(
          hi
            ? "लोकेशन की अनुमति नहीं मिली। नजदीकी अस्पताल खोजने के लिए अपना शहर लिखें।"
            : "Location permission denied. Enter your city to filter nearby hospitals.",
        );
      },
    );
  };

  const helplines = data?.helplines ?? [
    { label: "National Emergency", labelHi: "राष्ट्रीय आपातकाल", number: "112", description: "All-in-one emergency" },
    { label: "Ambulance", labelHi: "एम्बुलेंस", number: "108", description: "Free emergency ambulance" },
    { label: "Maternal & Child", labelHi: "मातृ एवं शिशु", number: "102", description: "Pregnancy & newborn" },
    { label: "Health Helpline", labelHi: "स्वास्थ्य हेल्पलाइन", number: "104", description: "State medical advice" },
  ];

  return (
    <div className="page-shell space-y-8 py-8">
      <PageHeader
        eyebrow={hi ? "आपातकालीन सहायता" : "Emergency SOS"}
        title={
          hi
            ? "तत्काल हेल्पलाइन (112 / 108) और नजदीकी अस्पताल"
            : "Emergency Helplines (112 / 108) & Nearby Hospitals"
        }
        description={
          hi
            ? "गंभीर लक्षणों में तुरंत 112 या 108 पर कॉल करें। यह पृष्ठ ऑफ़लाइन भी बुनियादी हेल्पलाइन दिखाता है।"
            : "For life-threatening symptoms, call 112 or 108 immediately. Medilo does not perform triage or ambulance dispatch."
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {helplines.map((h) => (
          <section
            key={h.number}
            className="flex flex-col justify-between gap-3 rounded-2xl border border-[#b3261e]/25 bg-[#fdf0ee] p-4 sm:p-5"
          >
            <div>
              <Badge tone="red">{h.number}</Badge>
              <h2 className="mt-2 text-base font-semibold text-[#102a28] sm:text-lg">
                {hi ? h.labelHi : h.label}
              </h2>
              <p className="mt-1 text-xs text-[#6e160f]">
                {hi ? (HELPLINE_DESC_HI[h.number] ?? h.description) : h.description}
              </p>
            </div>
            <a
              href={`tel:${h.number}`}
              className="inline-flex min-h-14 items-center justify-center gap-2 rounded-xl bg-[#b3261e] px-3 text-sm font-semibold text-white transition-colors hover:bg-[#8e1c16]"
            >
              <PhoneCall className="size-4" aria-hidden="true" />
              {hi ? `${h.number} कॉल करें` : `Call ${h.number}`}
            </a>
          </section>
        ))}
      </div>

      {data && (
        <section className="space-y-3 rounded-2xl border border-[#e6c88a] bg-[#fdf4e2] p-5 text-[#6b3f04]">
          <div className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="size-5 shrink-0" aria-hidden="true" />
            <span>
              {hi ? "तुरंत अस्पताल जाने के गंभीर संकेत:" : "Seek immediate emergency care if you notice:"}
            </span>
          </div>
          <ul className="grid gap-1.5 text-sm sm:grid-cols-2">
            {data.redFlagChecklist.map((flag) => (
              <li key={flag} className="flex items-start gap-2">
                <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <span>{hi ? (RED_FLAG_HI[flag] ?? flag) : flag}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="space-y-4 rounded-2xl border border-border bg-card p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-lg font-semibold">
            {hi ? "नजदीकी अस्पताल निर्देशिका" : "Nearby Hospital Directory"}
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <input
              aria-label={hi ? "शहर से अस्पताल खोजें" : "Filter hospitals by city"}
              placeholder={hi ? "शहर लिखें (जैसे जयपुर)" : "Filter city (e.g. Jaipur)"}
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="min-h-11 rounded-xl border border-border bg-background px-3 text-sm"
            />
            <Button type="button" variant="outline" onClick={() => void loadEmergency({ city })}>
              {hi ? "खोजें" : "Search"}
            </Button>
            <Button type="button" variant="secondary" onClick={handleUseLocation}>
              <MapPin aria-hidden="true" />
              {hi ? "GPS उपयोग करें" : "Use GPS"}
            </Button>
          </div>
        </div>

        {error && <p className="text-sm text-destructive">{error}</p>}
        {loading ? (
          <p className="text-sm text-muted-foreground">
            {hi ? "नजदीकी अस्पताल लोड हो रहे हैं…" : "Loading nearby hospitals..."}
          </p>
        ) : !data || data.facilities.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {hi
              ? "कोई अस्पताल नहीं मिला। तुरंत 112 या 108 पर कॉल करें।"
              : "No matching hospitals found. Call 112 or 108 directly."}
          </p>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {data.facilities.map((f) => (
              <div
                key={f.id}
                className="flex flex-col justify-between gap-3 rounded-xl border border-border p-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <Link href={`/providers/${f.slug}`} className="font-semibold hover:underline">
                      {f.name}
                    </Link>
                    {f.distanceKm !== null && (
                      <Badge tone="outline">
                        {hi ? `${f.distanceKm} कि.मी.` : `${f.distanceKm} km`}
                      </Badge>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {f.addressLine}, {localizeCity(f.city, lang)}, {localizeState(f.state, lang)}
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
                    {hi ? "रास्ता देखें (OSM)" : "Directions (OSM)"}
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
