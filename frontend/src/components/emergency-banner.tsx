"use client";

import { Phone } from "lucide-react";
import { useLanguage } from "@/lib/language-context";

export function EmergencyBanner() {
  const { t } = useLanguage();
  return (
    <div className="border-b border-destructive/15 bg-[#fdf1ef] text-[#5f1a14]">
      <div className="page-shell flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 py-1.5 text-center text-xs sm:text-sm">
        <Phone className="size-3.5 shrink-0" aria-hidden="true" />
        <span>
          <strong className="font-semibold">{t("emergency.title")}</strong>{" "}
          <a href="tel:108" className="font-bold underline underline-offset-2">
            108
          </a>{" "}
          — {t("emergency.banner")}
        </span>
      </div>
    </div>
  );
}
