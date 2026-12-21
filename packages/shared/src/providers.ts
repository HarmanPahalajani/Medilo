import { z } from "zod";
import {
  PROVIDER_TYPES,
  PRICE_CONFIDENCES,
  ROOM_CATEGORIES,
  SOURCE_TYPES,
  SERVICE_CATEGORIES,
  type PriceConfidence,
  type ProviderType,
  type RoomCategory,
  type ServiceCategory,
  type SourceType,
} from "./enums";

const optionalNumber = (schema: z.ZodNumber) =>
  z.preprocess(
    (value) => (value === "" || value === null || value === undefined ? undefined : value),
    z.coerce.number().pipe(schema).optional(),
  );

export const providerSearchSchema = z
  .object({
    q: z.string().trim().max(80).optional(),
    city: z.string().trim().min(2).max(100).optional(),
    type: z.enum(PROVIDER_TYPES).optional(),
    lat: optionalNumber(z.number().min(6).max(38)),
    lng: optionalNumber(z.number().min(68).max(98)),
    radiusKm: optionalNumber(z.number().min(1).max(50)).default(10),
    sort: z.enum(["relevance", "name", "distance"]).default("relevance"),
    page: z.coerce.number().int().min(1).max(10_000).default(1),
    pageSize: z.coerce.number().int().min(1).max(50).default(12),
  })
  .superRefine((value, ctx) => {
    if ((value.lat === undefined) !== (value.lng === undefined)) {
      ctx.addIssue({
        code: "custom",
        path: ["lat"],
        message: "Provide both latitude and longitude, or neither",
      });
    }
    if (!value.city && value.lat === undefined) {
      ctx.addIssue({
        code: "custom",
        path: ["city"],
        message: "Provide a city or area, or share your location",
      });
    }
  });

export type ProviderSearchInput = z.infer<typeof providerSearchSchema>;

export const providerDirectorySearchSchema = z
  .object({
    q: z.string().trim().max(80).optional(),
    city: z.string().trim().max(60).optional(),
    type: z.enum(PROVIDER_TYPES).optional(),
    specialty: z.string().trim().max(80).optional(),
    serviceId: z.uuid().optional(),
    minCost: optionalNumber(z.number().int().min(0).max(100_000_000)),
    maxCost: optionalNumber(z.number().int().min(0).max(100_000_000)),
    lat: optionalNumber(z.number().min(-90).max(90)),
    lng: optionalNumber(z.number().min(-180).max(180)),
    radiusKm: optionalNumber(z.number().min(1).max(100)),
    sort: z.enum(["relevance", "name", "distance"]).optional(),
    page: z.coerce.number().int().min(1).max(10_000).default(1),
    pageSize: z.coerce.number().int().min(1).max(50).default(12),
  })
  .superRefine((value, ctx) => {
    if ((value.lat === undefined) !== (value.lng === undefined)) {
      ctx.addIssue({
        code: "custom",
        path: ["lat"],
        message: "Provide both latitude and longitude, or neither",
      });
    }
    if (
      value.minCost !== undefined &&
      value.maxCost !== undefined &&
      value.minCost > value.maxCost
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["maxCost"],
        message: "Maximum cost must be at least the minimum cost",
      });
    }
  });

export type ProviderDirectorySearchInput = z.infer<typeof providerDirectorySearchSchema>;

export const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and hyphens");

/**
 * Base provider fields without defaults. Update schemas must be derived from
 * these: `.partial()` keeps `.default()` behaviour in Zod, so deriving the
 * update schema from the create schema would silently reset status flags.
 */
const providerFields = {
  name: z.string().trim().min(3, "Enter a provider name").max(120),
  type: z.enum(PROVIDER_TYPES),
  description: z.string().trim().min(10, "Describe the provider in a sentence").max(1200),
  addressLine: z.string().trim().min(3, "Enter an address").max(240),
  city: z.string().trim().min(2, "Enter a city").max(60),
  state: z.string().trim().min(2, "Enter a state").max(60),
  pincode: z.string().trim().regex(/^[1-9][0-9]{5}$/, "Enter a 6-digit Indian PIN code"),
  latitude: z.coerce.number().min(6).max(38),
  longitude: z.coerce.number().min(68).max(98),
  phone: z.string().trim().min(6, "Enter a contact number").max(24),
  website: z.preprocess(
    (value) => (value === "" ? undefined : value),
    z.url("Enter a full URL including https://").max(200).optional(),
  ),
  specialtyIds: z.array(z.uuid()).min(1, "Choose at least one specialty").max(10),
  verified: z.boolean(),
  active: z.boolean(),
  isDemo: z.boolean(),
};

export const providerCreateSchema = z.object({
  ...providerFields,
  verified: z.boolean().default(false),
  active: z.boolean().default(true),
  isDemo: z.boolean().default(false),
});

export const providerUpdateSchema = z
  .object(providerFields)
  .partial()
  .refine((value) => Object.keys(value).length > 0, "Provide at least one field to update");

const serviceFields = {
  name: z.string().trim().min(3, "Enter a service name").max(100),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and hyphens")
    .max(80)
    .optional(),
  category: z.enum(SERVICE_CATEGORIES),
  description: z.string().trim().min(10, "Describe the service").max(800),
  isDemo: z.boolean(),
};

export const serviceCreateSchema = z.object({
  ...serviceFields,
  isDemo: z.boolean().default(false),
});

export const serviceUpdateSchema = z
  .object({
    name: serviceFields.name,
    category: serviceFields.category,
    description: serviceFields.description,
    isDemo: serviceFields.isDemo,
  })
  .partial()
  .refine((value) => Object.keys(value).length > 0, "Provide at least one field to update");

const sourceFields = {
  name: z.string().trim().min(3, "Enter a source name").max(120),
  publisher: z.string().trim().min(2, "Enter the publisher").max(120),
  url: z.preprocess(
    (value) => (value === "" ? undefined : value),
    z.url("Enter a full URL including https://").max(300).optional(),
  ),
  type: z.enum(SOURCE_TYPES),
  description: z.string().trim().min(10, "Describe the source and its limitations").max(800),
  isDemo: z.boolean(),
  lastVerifiedAt: z.preprocess(
    (value) => (value === "" ? undefined : value),
    z.coerce.date().optional(),
  ),
};

export const sourceCreateSchema = z.object({
  ...sourceFields,
  isDemo: z.boolean().default(false),
});

export const sourceUpdateSchema = z
  .object(sourceFields)
  .partial()
  .refine((value) => Object.keys(value).length > 0, "Provide at least one field to update");

export const pricingCreateSchema = z
  .object({
    providerId: z.uuid("Choose a provider"),
    serviceId: z.uuid("Choose a service"),
    roomCategory: z.preprocess(
      (value) => (value === "" || value === undefined ? null : value),
      z.enum(ROOM_CATEGORIES).nullable().optional(),
    ),
    minPrice: z.coerce.number().int("Use whole rupees").min(0).max(100_000_000),
    maxPrice: z.coerce.number().int("Use whole rupees").min(0).max(100_000_000),
    confidence: z.enum(PRICE_CONFIDENCES),
    sourceId: z.uuid("Choose a data source"),
    effectiveFrom: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD"),
    effectiveTo: z.preprocess(
      (value) => (value === "" || value === null ? undefined : value),
      z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD")
        .optional(),
    )
      .nullable()
      .optional(),
    notes: z.preprocess(
      (value) => (value === "" ? null : value),
      z.string().trim().max(600).nullable().optional(),
    ),
    active: z.boolean().default(true),
    isDemo: z.boolean().default(false),
  })
  .refine((value) => value.maxPrice >= value.minPrice, {
    path: ["maxPrice"],
    message: "Maximum price must be at least the minimum price",
  })
  .refine(
    (value) => !value.effectiveTo || value.effectiveTo >= value.effectiveFrom,
    { path: ["effectiveTo"], message: "End date must be on or after the start date" },
  );

export const pricingUpdateSchema = z
  .object({
    roomCategory: z.preprocess(
      (value) => (value === "" ? null : value),
      z.enum(ROOM_CATEGORIES).nullable().optional(),
    ),
    minPrice: z.coerce.number().int().min(0).max(100_000_000).optional(),
    maxPrice: z.coerce.number().int().min(0).max(100_000_000).optional(),
    confidence: z.enum(PRICE_CONFIDENCES).optional(),
    sourceId: z.uuid().optional(),
    effectiveFrom: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD")
      .optional(),
    effectiveTo: z.preprocess(
      (value) => (value === "" ? null : value),
      z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD")
        .nullable()
        .optional(),
    ),
    notes: z.preprocess(
      (value) => (value === "" ? null : value),
      z.string().trim().max(600).nullable().optional(),
    ),
    active: z.boolean().optional(),
    isDemo: z.boolean().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, "Provide at least one field to update");

export type ProviderCreateInput = z.infer<typeof providerCreateSchema>;
export type ProviderUpdateInput = z.infer<typeof providerUpdateSchema>;
export type ServiceCreateInput = z.infer<typeof serviceCreateSchema>;
export type ServiceUpdateInput = z.infer<typeof serviceUpdateSchema>;
export type SourceCreateInput = z.infer<typeof sourceCreateSchema>;
export type SourceUpdateInput = z.infer<typeof sourceUpdateSchema>;
export type PricingCreateInput = z.infer<typeof pricingCreateSchema>;
export type PricingUpdateInput = z.infer<typeof pricingUpdateSchema>;

export const auditQuerySchema = z.object({
  entityType: z.string().trim().max(40).optional(),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
});

/* ----------------------------- DTO shapes ----------------------------- */

export interface SpecialtyDto {
  id: string;
  slug: string;
  name: string;
}

export interface ServiceDto {
  id: string;
  slug: string;
  name: string;
  category: ServiceCategory;
  description: string;
  isDemo: boolean;
}

export interface SourceDto {
  id: string;
  name: string;
  publisher: string;
  url: string | null;
  type: SourceType;
  description: string;
  lastVerifiedAt: string;
  isDemo: boolean;
}

export interface PricingRecordDto {
  id: string;
  providerId: string;
  serviceId: string;
  roomCategory: RoomCategory | null;
  minPrice: number;
  maxPrice: number;
  confidence: PriceConfidence;
  effectiveFrom: string;
  effectiveTo: string | null;
  lastUpdatedAt: string;
  notes: string | null;
  active: boolean;
  isDemo: boolean;
  source: SourceDto;
}

export interface ProviderSummary {
  id: string;
  slug: string;
  name: string;
  type: ProviderType;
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
  verified: boolean;
  isDemo: boolean;
  active: boolean;
  dataSource: {
    name: string;
    url: string | null;
    updatedAt: string | null;
    syncedAt: string | null;
  };
  specialties: SpecialtyDto[];
  distanceKm: number | null;
  indicativeFrom: number | null;
  indicativeTo: number | null;
  pricingCount: number;
}

export interface ProviderServicePricingDto {
  service: ServiceDto;
  pricing: Array<PricingRecordDto & { source: SourceDto }>;
}

export interface ProviderDetail extends ProviderSummary {
  services: ProviderServicePricingDto[];
  pricing: PricingRecordDto[];
  lastUpdatedAt: string | null;
}

export interface CatalogResponse {
  cities: string[];
  specialties: Array<{ id: string; slug: string; name: string; description: string | null }>;
  services: ServiceDto[];
  sources: SourceDto[];
  providerTypes: Array<{ value: ProviderType; label: string }>;
  roomCategories: Array<{ value: RoomCategory; label: string }>;
  serviceCategories: Array<{ value: ServiceCategory; label: string }>;
}
