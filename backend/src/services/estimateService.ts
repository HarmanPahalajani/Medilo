import type { EstimateQueryInput, EstimateResponse } from "@medilo/shared";
import type { Database } from "../db/client";
import { notFound } from "../lib/errors";
import { getEstimateService, listEstimatePricing } from "../repositories/pricingRepository";
import { calculateEstimate } from "./costEstimator";

export async function estimateCare(
  db: Database,
  input: EstimateQueryInput,
  asOf: Date = new Date(),
): Promise<EstimateResponse> {
  const found = await getEstimateService(db, {
    serviceId: input.serviceId,
    serviceSlug: input.serviceSlug,
  });
  if (!found) throw notFound("That treatment or service is not available.");

  const pricingRows = await listEstimatePricing(db, {
    city: input.city,
    serviceIds: [found.service.id, ...found.components.map((component) => component.serviceId)],
    providerType: input.providerType,
    providerIds: input.providerIds,
  });

  return calculateEstimate({
    service: found.service,
    components: found.components,
    pricingRows,
    city: input.city,
    roomCategory: input.roomCategory,
    providerType: input.providerType,
    asOf,
  });
}
