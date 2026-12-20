/**
 * Keyless map adapter.
 *
 * Default: OpenStreetMap embed (no API key, no tracking script). The embed URL is
 * documented at https://wiki.openstreetmap.org/wiki/Export#Embedding_an_OSM_map.
 * If NEXT_PUBLIC_MAP_PROVIDER=google and a key is supplied, we still avoid loading
 * the Google JS SDK and simply link out to Google Maps (with the key unused, so no
 * key is ever exposed needlessly). Set the key only if you later add a Google map.
 */
export type MapProvider = "osm" | "google";

export function getMapProvider(): MapProvider {
  const configured = (process.env.NEXT_PUBLIC_MAP_PROVIDER ?? "osm").toLowerCase();
  const hasKey = Boolean(process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY?.trim());
  return configured === "google" && hasKey ? "google" : "osm";
}

function round(value: number, digits = 6): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

/** OpenStreetMap embed URL around a point. Keyless. */
export function osmEmbedUrl(latitude: number, longitude: number): string {
  const latDelta = 0.008;
  const lngDelta = 0.012;
  const bbox = [
    round(longitude - lngDelta),
    round(latitude - latDelta),
    round(longitude + lngDelta),
    round(latitude + latDelta),
  ].join("%2C");
  return `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${round(latitude)}%2C${round(longitude)}`;
}

export function osmDirectionsUrl(latitude: number, longitude: number): string {
  return `https://www.openstreetmap.org/directions?from=&to=${round(latitude)}%2C${round(longitude)}#map=16/${round(latitude)}/${round(longitude)}`;
}

export function googleMapsUrl(latitude: number, longitude: number): string {
  return `https://www.google.com/maps/search/?api=1&query=${round(latitude)}%2C${round(longitude)}`;
}

export function directionsUrl(latitude: number, longitude: number): string {
  return getMapProvider() === "google"
    ? googleMapsUrl(latitude, longitude)
    : osmDirectionsUrl(latitude, longitude);
}
