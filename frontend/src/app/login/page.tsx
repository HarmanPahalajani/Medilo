import type { Metadata } from "next";
import { firstParam } from "@/lib/format";
import { LoginClient } from "./login-client";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to your private Swasthya Setu care plan, saved providers and reminders.",
};

/** Only allow same-site relative paths to avoid open redirects via ?next=. */
function safeNextPath(value: string): string | null {
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return null;
  if (value === "/login" || value === "/register") return null;
  return value;
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const next = safeNextPath(firstParam(params.next));
  return <LoginClient next={next} />;
}
