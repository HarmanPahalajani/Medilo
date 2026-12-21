import { Calculator } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";
import { Medilo3DMoment } from "@/components/medilo-3d-moment";
import { ButtonLink } from "@/components/ui/button";
import { LoadingState, PageHeader } from "@/components/ui/primitives";
import { firstParam } from "@/lib/format";
import { ProvidersClient, type ProviderFilters } from "./providers-client";

export const metadata: Metadata = {
  title: "Find care",
  description: "Search live OpenStreetMap healthcare listings by Indian city, provider type, or distance.",
};

type SearchParams = Record<string, string | string[] | undefined>;

export default async function ProvidersPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const initial: ProviderFilters = {
    q: firstParam(params.q),
    city: firstParam(params.city),
    type: firstParam(params.type),
    sort: firstParam(params.sort) || "relevance",
  };
  const initialPage = Math.max(1, Number.parseInt(firstParam(params.page), 10) || 1);

  return (
    <div className="page-shell space-y-7">
      <PageHeader
        eyebrow="Provider discovery"
        title="Find care that fits your needs"
        description="Search hospitals, clinics, diagnostic centres and doctors from live OpenStreetMap data. Listings show source and freshness; confirm services, hours and details directly with each facility."
        actions={
          <div className="flex items-center gap-3">
            <Medilo3DMoment variant="providers" />
            <ButtonLink href="/estimator" variant="outline">
              <Calculator aria-hidden="true" />
              Compare treatment costs
            </ButtonLink>
          </div>
        }
      />

      <Suspense fallback={<LoadingState label="Preparing provider search…" />}>
        <ProvidersClient
          key={`${JSON.stringify(initial)}-${initialPage}`}
          initial={initial}
          initialPage={initialPage}
        />
      </Suspense>
    </div>
  );
}
