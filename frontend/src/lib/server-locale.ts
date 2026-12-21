import { cookies } from "next/headers";
import type { AppLanguage } from "@medilo/shared";

export const LOCALE_COOKIE = "medilo_lang";

export async function getServerLocale(): Promise<AppLanguage> {
  try {
    const store = await cookies();
    const raw = store.get(LOCALE_COOKIE)?.value;
    return raw === "hi" ? "hi" : "en";
  } catch {
    return "en";
  }
}
