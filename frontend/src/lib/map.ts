/**
 * OpenStreetMap + Leaflet helpers. No API key or paid map SDK is used anywhere.
 */
export const OSM_TILE_URL = "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";
export const OSM_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors';

function round(value: number, digits = 6): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

export function osmDirectionsUrl(latitude: number, longitude: number): string {
  return `https://www.openstreetmap.org/directions?from=&to=${round(latitude)}%2C${round(longitude)}#map=16/${round(latitude)}/${round(longitude)}`;
}

export function directionsUrl(latitude: number, longitude: number): string {
  return osmDirectionsUrl(latitude, longitude);
}
