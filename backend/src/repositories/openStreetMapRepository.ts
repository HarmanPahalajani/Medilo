import { and, eq, gte, lte, sql } from "drizzle-orm";
import type { ProviderSummary } from "@swasthya/shared";
import type { Database } from "../db/client";
import { providers } from "../db/schema";

export interface OpenStreetMapProviderRecord {
  slug: string;
  externalId: string;
  name: string;
  type: ProviderSummary["type"];
  description: string;
  addressLine: string;
  city: string;
  state: string;
  pincode: string;
  latitude: number;
  longitude: number;
  phone: string;
  website: string | null;
  openingHours: string | null;
  sourceUrl: string;
  sourceUpdatedAt: Date | null;
}

function toSummary(
  row: typeof providers.$inferSelect,
  distanceKm: number | null,
): ProviderSummary {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    type: row.type,
    description: row.description,
    addressLine: row.addressLine,
    city: row.city,
    state: row.state,
    pincode: row.pincode,
    latitude: row.latitude,
    longitude: row.longitude,
    phone: row.phone,
    website: row.website,
    openingHours: row.openingHours,
    verified: row.verified,
    isDemo: row.isDemo,
    active: row.active,
    dataSource: {
      name: row.externalSource === "openstreetmap" ? "OpenStreetMap" : "Swasthya Setu directory",
      url: row.sourceUrl,
      updatedAt: row.sourceUpdatedAt?.toISOString() ?? null,
      syncedAt: row.lastSyncedAt?.toISOString() ?? null,
    },
    specialties: [],
    distanceKm,
    indicativeFrom: null,
    indicativeTo: null,
    pricingCount: 0,
  };
}

function getDistanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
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

export async function upsertOpenStreetMapProviders(
  db: Database,
  records: OpenStreetMapProviderRecord[],
  syncedAt: Date,
): Promise<ProviderSummary[]> {
  if (records.length === 0) return [];

  const rows = await db
    .insert(providers)
    .values(
      records.map((record) => ({
        slug: record.slug,
        name: record.name,
        type: record.type,
        description: record.description,
        addressLine: record.addressLine,
        city: record.city,
        state: record.state,
        pincode: record.pincode,
        latitude: record.latitude,
        longitude: record.longitude,
        phone: record.phone,
        website: record.website,
        openingHours: record.openingHours,
        externalSource: "openstreetmap",
        externalId: record.externalId,
        sourceUrl: record.sourceUrl,
        sourceUpdatedAt: record.sourceUpdatedAt,
        lastSyncedAt: syncedAt,
        verified: false,
        active: true,
        isDemo: false,
        updatedAt: syncedAt,
      })),
    )
    .onConflictDoUpdate({
      target: [providers.externalSource, providers.externalId],
      set: {
        name: sql`excluded.name`,
        type: sql`excluded.type`,
        description: sql`excluded.description`,
        addressLine: sql`excluded.address_line`,
        city: sql`excluded.city`,
        state: sql`excluded.state`,
        pincode: sql`excluded.pincode`,
        latitude: sql`excluded.latitude`,
        longitude: sql`excluded.longitude`,
        phone: sql`excluded.phone`,
        website: sql`excluded.website`,
        openingHours: sql`excluded.opening_hours`,
        sourceUrl: sql`excluded.source_url`,
        sourceUpdatedAt: sql`excluded.source_updated_at`,
        lastSyncedAt: syncedAt,
        verified: false,
        active: true,
        isDemo: false,
        updatedAt: syncedAt,
      },
    })
    .returning();

  return rows.map((row) => toSummary(row, null));
}

export async function findCachedOpenStreetMapProviders(
  db: Database,
  latitude: number,
  longitude: number,
  radiusKm: number,
): Promise<ProviderSummary[]> {
  const latitudeDelta = radiusKm / 110.574;
  const longitudeDelta = radiusKm / (111.32 * Math.max(Math.cos((latitude * Math.PI) / 180), 0.1));
  const rows = await db
    .select()
    .from(providers)
    .where(
      and(
        eq(providers.externalSource, "openstreetmap"),
        eq(providers.active, true),
        eq(providers.isDemo, false),
        gte(providers.latitude, latitude - latitudeDelta),
        lte(providers.latitude, latitude + latitudeDelta),
        gte(providers.longitude, longitude - longitudeDelta),
        lte(providers.longitude, longitude + longitudeDelta),
      ),
    )
    .limit(500);

  return rows
    .map((row) => ({
      row,
      distanceKm: getDistanceKm(latitude, longitude, row.latitude, row.longitude),
    }))
    .filter(({ distanceKm }) => distanceKm <= radiusKm)
    .map(({ row, distanceKm }) => toSummary(row, Math.round(distanceKm * 10) / 10));
}
