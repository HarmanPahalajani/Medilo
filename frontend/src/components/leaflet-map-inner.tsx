"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import Link from "next/link";
import { useEffect, useMemo } from "react";
import { CircleMarker, MapContainer, Marker, Popup, TileLayer, useMap } from "react-leaflet";
import { useLanguage } from "@/lib/language-context";
import { osmDirectionsUrl, OSM_ATTRIBUTION, OSM_TILE_URL } from "@/lib/map";

export interface MapMarkerItem {
  id: string;
  slug: string;
  name: string;
  subtitle?: string;
  latitude: number;
  longitude: number;
  address?: string;
}

export interface LeafletMapProps {
  markers: MapMarkerItem[];
  userCoords?: { lat: number; lng: number } | null;
  heightClassName?: string;
  singleZoom?: number;
}

const INDIA_CENTER: [number, number] = [22.9734, 78.6569];
const INDIA_ZOOM = 5;

const TEAL_PIN_ICON = L.divIcon({
  className: "medilo-map-pin",
  html: `<svg xmlns="http://www.w3.org/2000/svg" width="28" height="36" viewBox="0 0 28 36" fill="none" aria-hidden="true">
    <path d="M14 1.5C7.1 1.5 1.5 7.05 1.5 13.9C1.5 22.9 14 34.5 14 34.5C14 34.5 26.5 22.9 26.5 13.9C26.5 7.05 20.9 1.5 14 1.5Z" fill="#0e6b61" stroke="#ffffff" stroke-width="2.5"/>
    <circle cx="14" cy="13.8" r="5" fill="#ffffff"/>
  </svg>`,
  iconSize: [28, 36],
  iconAnchor: [14, 35],
  popupAnchor: [0, -32],
});

function FitViewport({
  points,
  singleZoom,
}: {
  points: Array<[number, number]>;
  singleZoom: number;
}) {
  const map = useMap();

  useEffect(() => {
    if (points.length === 0) {
      map.setView(INDIA_CENTER, INDIA_ZOOM, { animate: false });
      return;
    }
    if (points.length === 1) {
      map.setView(points[0], singleZoom, { animate: false });
      return;
    }
    const bounds = L.latLngBounds(points);
    map.fitBounds(bounds, { padding: [36, 36], maxZoom: 15, animate: false });
  }, [map, points, singleZoom]);

  return null;
}

export default function LeafletMapInner({
  markers,
  userCoords = null,
  heightClassName = "h-72",
  singleZoom = 15,
}: LeafletMapProps) {
  const { L } = useLanguage();
  const validMarkers = useMemo(
    () =>
      markers.filter(
        (m) =>
          Number.isFinite(m.latitude) &&
          Number.isFinite(m.longitude) &&
          m.latitude >= -90 &&
          m.latitude <= 90 &&
          m.longitude >= -180 &&
          m.longitude <= 180,
      ),
    [markers],
  );

  const fitPoints = useMemo<Array<[number, number]>>(() => {
    const pts: Array<[number, number]> = validMarkers.map((m) => [m.latitude, m.longitude]);
    if (userCoords && Number.isFinite(userCoords.lat) && Number.isFinite(userCoords.lng)) {
      pts.push([userCoords.lat, userCoords.lng]);
    }
    return pts;
  }, [validMarkers, userCoords]);

  const initialCenter = fitPoints[0] ?? INDIA_CENTER;
  const initialZoom = fitPoints.length === 1 ? singleZoom : INDIA_ZOOM;

  return (
    <div
      className={`relative z-0 w-full overflow-hidden rounded-xl border border-border bg-muted ${heightClassName}`}
    >
      <MapContainer
        center={initialCenter}
        zoom={initialZoom}
        scrollWheelZoom={false}
        className="h-full w-full"
      >
        <TileLayer url={OSM_TILE_URL} attribution={OSM_ATTRIBUTION} />
        <FitViewport points={fitPoints} singleZoom={singleZoom} />

        {userCoords ? (
          <CircleMarker
            center={[userCoords.lat, userCoords.lng]}
            radius={8}
            pathOptions={{
              color: "#ffffff",
              weight: 2,
              fillColor: "#1c5d99",
              fillOpacity: 0.95,
            }}
          >
            <Popup>
              <span className="text-xs font-medium text-foreground">
                {L("Your approximate location", "आपका अनुमानित स्थान")}
              </span>
            </Popup>
          </CircleMarker>
        ) : null}

        {validMarkers.map((item) => (
          <Marker key={item.id} position={[item.latitude, item.longitude]} icon={TEAL_PIN_ICON}>
            <Popup>
              <div className="min-w-[180px] space-y-1 text-xs leading-snug">
                <p className="font-semibold text-foreground">{item.name}</p>
                {item.subtitle ? <p className="text-muted-foreground">{item.subtitle}</p> : null}
                {item.address ? <p className="text-muted-foreground">{item.address}</p> : null}
                <div className="flex items-center gap-3 pt-1">
                  <Link
                    href={`/providers/${item.slug}`}
                    className="font-semibold text-primary underline-offset-2 hover:underline"
                  >
                    {L("View details", "विवरण देखें")}
                  </Link>
                  <a
                    href={osmDirectionsUrl(item.latitude, item.longitude)}
                    target="_blank"
                    rel="noreferrer"
                    className="font-medium text-primary underline-offset-2 hover:underline"
                  >
                    {L("Directions", "रास्ता देखें")}
                  </a>
                </div>
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
}
