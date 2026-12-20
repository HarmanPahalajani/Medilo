const DEFAULT_API_URL = "https://medilo-678728763778.asia-southeast1.run.app";

export const API_BASE_URL = (
  process.env.EXPO_PUBLIC_API_URL?.trim() || DEFAULT_API_URL
).replace(/\/$/, "");

export const DEMO_PATIENT_EMAIL = "patient@medilo.demo";
export const DEMO_PATIENT_PASSWORD = "PatientDemo!2026";

export const EMERGENCY_NUMBERS = [
  { label: "Ambulance", labelHi: "एम्बुलेंस", number: "108" },
  { label: "National ER", labelHi: "आपातकालीन सेवा", number: "112" },
  { label: "Mental health", labelHi: "मानसिक स्वास्थ्य", number: "14416" },
  { label: "Women", labelHi: "महिला हेल्पलाइन", number: "1091" },
  { label: "Childline", labelHi: "चाइल्डलाइन", number: "1098" },
] as const;

export function osmDirectionsUrl(latitude: number, longitude: number): string {
  const lat = Math.round(latitude * 1_000_000) / 1_000_000;
  const lng = Math.round(longitude * 1_000_000) / 1_000_000;
  return `https://www.openstreetmap.org/directions?from=&to=${lat}%2C${lng}#map=16/${lat}/${lng}`;
}

export function formatInr(amount: number): string {
  return `₹${Math.round(amount).toLocaleString("en-IN")}`;
}

export function formatInrRange(min: number | null, max: number | null): string {
  if (min === null || max === null) return "Price not listed";
  if (min === max) return formatInr(min);
  return `${formatInr(min)} – ${formatInr(max)}`;
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}
