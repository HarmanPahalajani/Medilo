"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { useLanguage } from "@/lib/language-context";
import type { LeafletMapProps } from "./leaflet-map-inner";

const DynamicLeafletMap = dynamic(() => import("./leaflet-map-inner"), {
  ssr: false,
  loading: () => <MapFallbackLoader />,
});

function MapFallbackLoader() {
  const { L } = useLanguage();
  const [timedOut, setTimedOut] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setTimedOut(true), 6000);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div
      className="flex h-full min-h-56 w-full flex-col items-center justify-center gap-2 rounded-xl border border-border bg-muted p-4 text-center text-sm text-muted-foreground"
      aria-label={L("Loading map", "नक्शा लोड हो रहा है")}
    >
      <span>
        {timedOut
          ? L(
              "Map tiles are taking longer than expected on this connection.",
              "इस नेटवर्क पर नक्शा लोड होने में सामान्य से अधिक समय लग रहा है।",
            )
          : L("Loading interactive map…", "इंटरैक्टिव नक्शा लोड हो रहा है…")}
      </span>
      {timedOut ? (
        <a
          href="https://www.openstreetmap.org/"
          target="_blank"
          rel="noreferrer"
          className="inline-flex min-h-11 items-center font-semibold text-primary underline underline-offset-4"
        >
          {L("Open OpenStreetMap directly", "सीधे OpenStreetMap खोलें")}
        </a>
      ) : null}
    </div>
  );
}

export type { MapMarkerItem, LeafletMapProps } from "./leaflet-map-inner";

export function LeafletMap(props: LeafletMapProps) {
  return <DynamicLeafletMap {...props} />;
}
