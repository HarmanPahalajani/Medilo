import type { Metadata } from "next";
import { firstParam } from "@/lib/format";
import { RegisterClient } from "./register-client";

export const metadata: Metadata = {
  title: "Create account",
  description:
    "Create a private Swasthya Setu account to keep a care plan, saved providers, appointments, planned expenses and reminders.",
};

function safeNextPath(value: string): string | null {
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return null;
  if (value === "/login" || value === "/register") return null;
  return value;
}

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const next = safeNextPath(firstParam(params.next));
  return <RegisterClient next={next} />;
}
