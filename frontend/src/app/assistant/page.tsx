import type { Metadata } from "next";
import { firstParam } from "@/lib/format";
import { AssistantClient } from "./assistant-client";

export const metadata: Metadata = {
  title: "Assistant & care guide",
  description:
    "Ask the Swasthya Setu assistant in English or Hindi, or use the rule-based guided specialty finder that works without any AI provider. Honest unavailable states, emergency guidance and medical disclaimer included.",
};

export default async function AssistantPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const initialTab = firstParam(params.tab) === "guide" ? "guide" : "chat";
  return <AssistantClient initialTab={initialTab} />;
}
