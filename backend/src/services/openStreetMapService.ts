import { createHash } from "node:crypto";
import { z } from "zod";
import type { PaginationMeta, ProviderSummary, ProviderSearchInput, ProviderType } from "@swasthya/shared";
import type { AppConfig } from "../config/env";
import type { Database } from "../db/client";
import { AppError } from "../lib/errors";
import {
  findCachedOpenStreetMapProviders,
  upsertOpenStreetMapProviders,
  type OpenStreetMapProviderRecord,
} from "../repositories/openStreetMapRepository";

const NOMINATIM_CACHE_MS = 24 * 60 * 60 * 1000;
const OVERPASS_CACHE_MS = 3 * 60 * 1000;
const OVERPASS_RESULT_LIMIT = 300;
const OVERPASS_FALLBACK_URL = "https://overpass.openstreetmap.fr/api/interpreter";
const OSM_ATTRIBUTION_URL = "https://www.openstreetmap.org/copyright";
const OSM_ATTRIBUTION = "© OpenStreetMap contributors";
const OSM_SOURCE_URL = "https://www.openstreetmap.org";

const elementSchema = z.object({
  type: z.enum(["node", "way", "relation"]),
  id: z.number().int().positive(),
  lat: z.number().optional(),
  lon: z.number().optional(),
  center: z.object({ lat: z.number(), lon: z.number() }).optional(),
  tags: z.record(z.string(), z.string()).default({}),
  timestamp: z.string().optional(),
});

const overpassSchema = z.object({ elements: z.array(elementSchema) });
const nominatimSchema = z.array(
  z.object({
    lat: z.string(),
    lon: z.string(),
    name: z.string().optional(),
    display_name: z.string(),
    address: z.record(z.string(), z.string()).optional(),
  }),
);

type OsmElement = z.infer<typeof elementSchema>;
type SearchArea = { lat: number; lng: number; city: string; state: string; label: string };
type CacheEntry = { items: ProviderSummary[]; fetchedAt: string; expiresAt: number };

export interface ProviderSearchService {
  search(input: ProviderSearchInput): Promise<{
    items: ProviderSummary[];
    total: number;
    source: NonNullable<PaginationMeta["source"]>;
  }>;
}

interface OpenStreetMapServiceOptions {
  fetcher?: typeof fetch;
  now?: () => Date;
}

let nominatimQueue = Promise.resolve();
let lastNominatimStartedAt = 0;

async function fetchNominatim(
  fetcher: typeof fetch,
  url: URL,
  userAgent: string,
): Promise<Response> {
  const request = nominatimQueue.then(async () => {
    const wait = Math.max(0, 1000 - (Date.now() - lastNominatimStartedAt));
    if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
    lastNominatimStartedAt = Date.now();
    return fetcher(url, {
      headers: { "user-agent": userAgent, accept: "application/json" },
      signal: AbortSignal.timeout(15_000),
    });
  });
  nominatimQueue = request.then(
    () => undefined,
    () => undefined,
  );
  return request;
}

function addressPart(address: Record<string, string>, ...keys: string[]): string {
  for (const key of keys) {
    const value = address[key]?.trim();
    if (value) return value;
  }
  return "";
}

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const radians = (degrees: number) => (degrees * Math.PI) / 180;
  const latitudeDelta = radians(lat2 - lat1);
  const longitudeDelta = radians(lng2 - lng1);
  const haversine =
    Math.sin(latitudeDelta / 2) ** 2 +
    Math.cos(radians(lat1)) *
      Math.cos(radians(lat2)) *
      Math.sin(longitudeDelta / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine));
}

function providerType(tags: Record<string, string>): ProviderType | null {
  const healthcare = tags.healthcare?.toLowerCase();
  const amenity = tags.amenity?.toLowerCase();
  if (healthcare === "hospital" || amenity === "hospital") return "hospital";
  if (healthcare === "clinic" || amenity === "clinic") return "clinic";
  if (["laboratory", "diagnostic_centre"].includes(healthcare ?? "")) return "diagnostic_center";
  if (["doctor", "specialist"].includes(healthcare ?? "") || ["doctors", "dentist"].includes(amenity ?? "")) {
    return "doctor";
  }
  return null;
}

function websiteUrl(value: string | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value.includes("://") ? value : `https://${value}`);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
}

function normalizeElement(
  element: OsmElement,
  area: SearchArea,
): OpenStreetMapProviderRecord | null {
  const type = providerType(element.tags);
  const name = element.tags.name?.trim() || element.tags["name:en"]?.trim();
  const latitude = element.lat ?? element.center?.lat;
  const longitude = element.lon ?? element.center?.lon;
  if (!type || !name || latitude === undefined || longitude === undefined) return null;

  const address = element.tags;
  const street = [address["addr:housenumber"], address["addr:street"]]
    .filter(Boolean)
    .join(" ");
  const areaAddress = addressPart(address, "addr:suburb", "addr:neighbourhood");
  const addressLine = [street, areaAddress].filter(Boolean).join(", ");
  const sourceUpdatedAt = element.timestamp ? new Date(element.timestamp) : null;

  return {
    slug: `osm-${element.type}-${element.id}`,
    externalId: `${element.type}/${element.id}`,
    name,
    type,
    description: `${type.replaceAll("_", " ")} listed in OpenStreetMap. Confirm services and opening hours with the facility.`,
    addressLine,
    city: addressPart(address, "addr:city", "addr:town", "addr:village") || area.city,
    state: addressPart(address, "addr:state") || area.state,
    pincode: addressPart(address, "addr:postcode"),
    latitude,
    longitude,
    phone: addressPart(address, "phone", "contact:phone"),
    website: websiteUrl(address.website || address["contact:website"]),
    openingHours: address.opening_hours || null,
    sourceUrl: `${OSM_SOURCE_URL}/${element.type}/${element.id}`,
    sourceUpdatedAt:
      sourceUpdatedAt && !Number.isNaN(sourceUpdatedAt.getTime()) ? sourceUpdatedAt : null,
  };
}

function filterAndPage(
  items: ProviderSummary[],
  input: ProviderSearchInput,
  area: SearchArea,
) {
  const query = input.q?.toLocaleLowerCase().trim();
  const matching = items.filter((item) => {
    if (input.type && item.type !== input.type) return false;
    if (!query) return true;
    return [item.name, item.addressLine, item.city, item.state]
      .filter(Boolean)
      .some((value) => value.toLocaleLowerCase().includes(query));
  });

  const withDistances = matching.map((item) => ({
    ...item,
    distanceKm: Math.round(haversineKm(area.lat, area.lng, item.latitude, item.longitude) * 10) / 10,
  }));
  const sorted =
    input.sort === "name"
      ? withDistances.sort((a, b) => a.name.localeCompare(b.name))
      : input.sort === "distance"
        ? withDistances.sort((a, b) => (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity))
        : withDistances;
  const start = (input.page - 1) * input.pageSize;
  return { items: sorted.slice(start, start + input.pageSize), total: sorted.length };
}

export function createOpenStreetMapProviderSearch(
  db: Database,
  config: AppConfig,
  options: OpenStreetMapServiceOptions = {},
): ProviderSearchService {
  const fetcher = options.fetcher ?? fetch;
  const now = options.now ?? (() => new Date());
  const userAgent = `SwasthyaSetu/1.0${config.openStreetMap.contactEmail ? ` (contact: ${config.openStreetMap.contactEmail})` : ""}`;
  const geocodeCache = new Map<string, { area: SearchArea; expiresAt: number }>();
  const searchCache = new Map<string, CacheEntry>();

  async function geocodeCity(city: string): Promise<SearchArea> {
    const key = city.toLocaleLowerCase().trim();
    const cached = geocodeCache.get(key);
    if (cached && cached.expiresAt > now().getTime()) return cached.area;

    const url = new URL(`${config.openStreetMap.nominatimUrl}/search`);
    url.searchParams.set("q", `${city}, India`);
    url.searchParams.set("format", "jsonv2");
    url.searchParams.set("addressdetails", "1");
    url.searchParams.set("limit", "1");
    url.searchParams.set("countrycodes", "in");
    if (config.openStreetMap.contactEmail) url.searchParams.set("email", config.openStreetMap.contactEmail);

    let response: Response;
    try {
      response = await fetchNominatim(fetcher, url, userAgent);
    } catch {
      throw new AppError(
        503,
        "LOCATION_LOOKUP_FAILED",
        "The location search service is unavailable. Try again shortly.",
      );
    }
    if (!response.ok) {
      throw new AppError(
        502,
        "LOCATION_LOOKUP_FAILED",
        "The location search service is unavailable. Try again shortly.",
      );
    }

    const parsed = nominatimSchema.safeParse(await response.json());
    if (!parsed.success) {
      throw new AppError(502, "LOCATION_LOOKUP_INVALID", "The location search returned invalid data.");
    }
    const result = parsed.data[0];
    if (!result) {
      throw new AppError(404, "LOCATION_NOT_FOUND", "No matching place in India was found.");
    }

    const address = result.address ?? {};
    const cityName =
      addressPart(address, "city", "town", "village", "municipality", "county", "state_district") ||
      result.name ||
      city;
    const state = addressPart(address, "state");
    const area = {
      lat: Number(result.lat),
      lng: Number(result.lon),
      city: cityName,
      state,
      label: [cityName, state].filter(Boolean).join(", "),
    };
    geocodeCache.set(key, { area, expiresAt: now().getTime() + NOMINATIM_CACHE_MS });
    return area;
  }

  async function loadElements(area: SearchArea, radiusKm: number): Promise<OsmElement[]> {
    const radiusMeters = Math.round(radiusKm * 1000);
    const query = `[out:json][timeout:20];(nwr(around:${radiusMeters},${area.lat},${area.lng})[amenity~"^(hospital|clinic|doctors|dentist)$"];nwr(around:${radiusMeters},${area.lat},${area.lng})[healthcare~"^(hospital|clinic|doctor|specialist|laboratory|diagnostic_centre)$"];);out center tags meta ${OVERPASS_RESULT_LIMIT};`;
    const endpoints = [...new Set([config.openStreetMap.overpassUrl, OVERPASS_FALLBACK_URL])];
    let lastError = new AppError(
      503,
      "PROVIDER_SOURCE_UNAVAILABLE",
      "OpenStreetMap provider search is temporarily unavailable.",
    );

    for (const endpoint of endpoints) {
      let response: Response;
      try {
        response = await fetcher(endpoint, {
          method: "POST",
          headers: {
            "content-type": "application/x-www-form-urlencoded",
            "user-agent": userAgent,
            accept: "application/json",
          },
          body: new URLSearchParams({ data: query }),
          signal: AbortSignal.timeout(25_000),
        });
      } catch {
        lastError = new AppError(
          503,
          "PROVIDER_SOURCE_UNAVAILABLE",
          "OpenStreetMap provider search is temporarily unavailable.",
        );
        continue;
      }

      if (!response.ok) {
        lastError = new AppError(
          503,
          "PROVIDER_SOURCE_UNAVAILABLE",
          "OpenStreetMap provider search is temporarily unavailable.",
        );
        continue;
      }

      let payload: unknown;
      try {
        payload = await response.json();
      } catch {
        lastError = new AppError(
          502,
          "PROVIDER_SOURCE_INVALID",
          "OpenStreetMap returned data that could not be processed.",
        );
        continue;
      }
      const parsed = overpassSchema.safeParse(payload);
      if (!parsed.success) {
        lastError = new AppError(
          502,
          "PROVIDER_SOURCE_INVALID",
          "OpenStreetMap returned data that could not be processed.",
        );
        continue;
      }
      return parsed.data.elements;
    }

    throw lastError;
  }

  return {
    async search(input) {
      const area =
        input.lat !== undefined && input.lng !== undefined
          ? {
              lat: input.lat,
              lng: input.lng,
              city: "Near your location",
              state: "",
              label: "Near your location",
            }
          : await geocodeCity(input.city!);
      const radiusKm = input.radiusKm ?? 10;
      const rounded = `${area.lat.toFixed(4)}:${area.lng.toFixed(4)}:${radiusKm}`;
      const cacheKey = createHash("sha256").update(rounded).digest("hex");
      const cached = searchCache.get(cacheKey);
      let allItems: ProviderSummary[];
      let status: "live" | "cached";
      let fetchedAt: string;

      if (cached && cached.expiresAt > now().getTime()) {
        allItems = cached.items;
        status = "cached";
        fetchedAt = cached.fetchedAt;
      } else {
        let elements: OsmElement[];
        try {
          elements = await loadElements(area, radiusKm);
        } catch (error) {
          const persisted = await findCachedOpenStreetMapProviders(db, area.lat, area.lng, radiusKm);
          if (persisted.length === 0) {
            if (error instanceof AppError) throw error;
            throw new AppError(
              503,
              "PROVIDER_SOURCE_UNAVAILABLE",
              "OpenStreetMap provider search is unavailable and no saved source records exist for this area.",
            );
          }
          allItems = persisted;
          status = "cached";
          fetchedAt = persisted
            .map((item) => item.dataSource.syncedAt)
            .filter((value): value is string => value !== null)
            .sort()
            .at(-1) ?? new Date(0).toISOString();
          const result = filterAndPage(allItems, input, area);
          return {
            ...result,
            source: {
              name: "OpenStreetMap",
              url: OSM_ATTRIBUTION_URL,
              attribution: OSM_ATTRIBUTION,
              status,
              lastFetchedAt: fetchedAt,
              location: area.label,
            },
          };
        }

        const uniqueElements = new Map(
          elements.map((element) => [`${element.type}/${element.id}`, element]),
        );
        const syncedAt = now();
        const records = [...uniqueElements.values()]
          .map((element) => normalizeElement(element, area))
          .filter((record): record is OpenStreetMapProviderRecord => record !== null);
        allItems = await upsertOpenStreetMapProviders(db, records, syncedAt);
        allItems = allItems.filter(
          (item) => haversineKm(area.lat, area.lng, item.latitude, item.longitude) <= radiusKm,
        );
        fetchedAt = syncedAt.toISOString();
        status = "live";
        searchCache.set(cacheKey, {
          items: allItems,
          fetchedAt,
          expiresAt: now().getTime() + OVERPASS_CACHE_MS,
        });
      }

      const result = filterAndPage(allItems, input, area);
      return {
        ...result,
        source: {
          name: "OpenStreetMap",
          url: OSM_ATTRIBUTION_URL,
          attribution: OSM_ATTRIBUTION,
          status,
          lastFetchedAt: fetchedAt,
          location: area.label,
        },
      };
    },
  };
}
