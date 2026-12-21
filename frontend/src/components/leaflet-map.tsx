"use client";

import dynamic from "next/dynamic";
import type { LeafletMapProps } from "./leaflet-map-inner";

const DynamicLeafletMap = dynamic(() => import("./leaflet-map-inner"), {
  ssr: false,
  loading: () => (
    <div
      className="flex h-full min-h-56 w-full animate-pulse items-center justify-center rounded-xl border border-border bg-muted text-xs text-muted-foreground"
      aria-label="Loading map"
    >
      Loading interactive map…
    </div>
  ),
});

export type { MapMarkerItem, LeafletMapProps } from "./leaflet-map-inner";

export function LeafletMap(props: LeafletMapProps) {
  return <DynamicLeafletMap {...props} />;
}
