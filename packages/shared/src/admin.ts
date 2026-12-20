import type {
  PriceConfidence,
  ProviderType,
  RoomCategory,
  ServiceCategory,
  SourceType,
} from "./enums";

export interface AdminProvider {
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
  verified: boolean;
  active: boolean;
  isDemo: boolean;
  specialtyIds: string[];
  specialtyNames: string[];
  pricingCount: number;
  updatedAt: string;
}

export interface AdminPricingRecord {
  id: string;
  providerId: string;
  providerName: string;
  serviceId: string;
  serviceName: string;
  roomCategory: RoomCategory | null;
  minPrice: number;
  maxPrice: number;
  confidence: PriceConfidence;
  sourceId: string;
  sourceName: string;
  effectiveFrom: string;
  effectiveTo: string | null;
  lastUpdatedAt: string;
  notes: string | null;
  active: boolean;
  isDemo: boolean;
}

export interface AdminService {
  id: string;
  slug: string;
  name: string;
  category: ServiceCategory;
  description: string;
  active: boolean;
  isDemo: boolean;
  updatedAt: string;
}

export interface AdminSource {
  id: string;
  name: string;
  publisher: string;
  url: string | null;
  type: SourceType;
  description: string;
  lastVerifiedAt: string;
  isDemo: boolean;
  updatedAt: string;
}

export interface AdminStats {
  providers: number;
  activeProviders: number;
  services: number;
  pricingRecords: number;
  activePricingRecords: number;
  sources: number;
  auditEvents: number;
  patients: number;
  carePlans: number;
}

export interface AuditEventDto {
  id: string;
  actorUserId: string | null;
  actorName: string | null;
  action: string;
  entityType: string;
  entityId: string;
  before: unknown;
  after: unknown;
  createdAt: string;
}
