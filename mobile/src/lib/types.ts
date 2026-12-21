export type UserRole = "patient" | "admin";
export type PriceConfidence = "high" | "medium" | "low";
export type ProviderType = "hospital" | "clinic" | "diagnostic_center" | "doctor";
export type RoomCategory = "general" | "semi_private" | "private" | "icu";

export interface PublicUser {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  isDemo: boolean;
  consentAt: string;
  createdAt: string;
}

export interface SourceDto {
  id: string;
  name: string;
  publisher: string;
  url: string | null;
  type: string;
  description: string;
  lastVerifiedAt: string;
  isDemo: boolean;
}

export interface SpecialtyDto {
  id: string;
  slug: string;
  name: string;
}

export interface ServiceDto {
  id: string;
  slug: string;
  name: string;
  category: string;
  description: string;
  isDemo: boolean;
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

export interface PricingRecordDto {
  id: string;
  roomCategory: RoomCategory | null;
  minPrice: number;
  maxPrice: number;
  confidence: PriceConfidence;
  effectiveFrom: string;
  effectiveTo: string | null;
  lastUpdatedAt: string;
  notes: string | null;
  isDemo: boolean;
  source: SourceDto;
}

export interface ProviderDetail extends ProviderSummary {
  services: Array<{
    service: ServiceDto;
    pricing: PricingRecordDto[];
  }>;
  lastUpdatedAt: string | null;
}

export interface CatalogResponse {
  cities: string[];
  services: ServiceDto[];
}

export interface EstimateItem {
  serviceId: string;
  serviceName: string;
  category: string;
  quantity: number;
  minPrice: number | null;
  maxPrice: number | null;
  available: boolean;
  confidence: PriceConfidence | null;
  note: string | null;
}

export interface EstimateOption {
  providerId: string;
  providerName: string;
  providerSlug: string;
  providerType: ProviderType;
  verified: boolean;
  isDemo: boolean;
  quoteLabel?: string;
  locality: string;
  items: EstimateItem[];
  missingComponents: string[];
  totalMin: number;
  totalMax: number;
  confidence: PriceConfidence;
  sourceNames: string[];
  lastUpdatedAt: string;
  recommended: boolean;
}

export interface EstimateResponse {
  service: { id: string; name: string; category: string; description: string };
  city: string;
  cityTier?: {
    city: string;
    tier: string;
    tierLabel: string;
    classificationRef: string;
  };
  roomCategory: string | null;
  publicReference?: {
    label: string;
    verificationStatus: string;
    appliedTierLabel: string;
    pmjay: {
      procedureCode: string;
      appliedTierRateInr: number | null;
      implantNote: string | null;
    } | null;
    cghs: {
      procedureCode: string;
      appliedNonNabhInr: number | null;
      appliedNabhInr: number | null;
    } | null;
    items: Array<{
      serviceId: string;
      serviceName: string;
      quantity: number;
      pmjayTierRateInr: number | null;
      appliedTotalNonNabhInr: number | null;
      appliedTotalNabhInr: number | null;
      verificationStatus: string;
    }>;
    pmjayPackageTotalInr: number | null;
    totalNonNabhInr: number | null;
    totalNabhInr: number | null;
  };
  privateAssumption?: {
    label: string;
    assumedMultiplier: number;
    estimatedMinInr: number | null;
    estimatedMidInr: number | null;
    estimatedMaxInr: number | null;
    disclaimer: string;
  };
  options: EstimateOption[];
  assumptions: string[];
  disclaimer: string;
}

export interface AssistantReply {
  answer: string;
  mode: "ai" | "safety" | "unavailable";
  provider: string | null;
  disclaimer: string;
  emergencyNotice: boolean;
  language: "en" | "hi";
}

export interface GuideResponse {
  matched: Array<{ slug: string; name: string; reason: string }>;
  steps: string[];
  emergencyNotice: boolean;
  disclaimer: string;
}

export interface CarePlanDetail {
  id: string;
  title: string;
  notes: string | null;
  status: string;
  appointments: Array<{
    id: string;
    title: string;
    scheduledAt: string;
    providerName: string | null;
    status: string;
  }>;
  expenses: Array<{
    id: string;
    label: string;
    amount: number;
    category: string;
    status: string;
  }>;
  reminders: Array<{
    id: string;
    title: string;
    dueAt: string;
    completed: boolean;
  }>;
  totals: { planned: number; paid: number; total: number };
}

export interface SavedProviderDto {
  providerId: string;
  savedAt: string;
  provider: {
    id: string;
    slug: string;
    name: string;
    type: string;
    city: string;
    state: string;
    phone: string;
    verified: boolean;
    isDemo: boolean;
  };
}

export interface HealthResponse {
  status: string;
  database: string;
  version: string;
  assistant: string;
  environment: string;
  time: string;
}

export const PROVIDER_TYPE_LABELS: Record<ProviderType, string> = {
  hospital: "Hospital",
  clinic: "Clinic",
  diagnostic_center: "Diagnostic centre",
  doctor: "Doctor",
};

export const ROOM_LABELS: Record<RoomCategory, string> = {
  general: "General ward",
  semi_private: "Semi-private",
  private: "Private room",
  icu: "ICU / Critical care",
};
