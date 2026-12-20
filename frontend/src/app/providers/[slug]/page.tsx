import type { Metadata } from "next";
import { ProviderDetailClient } from "./provider-detail-client";

export const metadata: Metadata = {
  title: "Provider details",
};

export default async function ProviderDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <ProviderDetailClient slug={slug} />;
}
