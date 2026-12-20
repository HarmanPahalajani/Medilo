import type { Metadata } from "next";
import { EstimatorClient } from "./estimator-client";

export const metadata: Metadata = {
  title: "Cost estimator",
  description:
    "Compare Indian healthcare costs when source-backed provider price data is available. Estimates are indicative, never guaranteed.",
};

type SearchParams = Record<string, string | string[] | undefined>;

function param(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

export default async function EstimatorPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const initial = {
    serviceId: param(params.serviceId),
    city: param(params.city),
    roomCategory: param(params.roomCategory),
    providerType: param(params.providerType),
  };
  const initialProviderIds = param(params.providerIds)
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean)
    .slice(0, 6);

  return (
    <EstimatorClient
      key={`${initial.serviceId}|${initial.city}|${initial.roomCategory}|${initial.providerType}|${initialProviderIds.join(",")}`}
      initial={initial}
      initialProviderIds={initialProviderIds}
    />
  );
}
