"use client";

import { Phone } from "lucide-react";
import Link from "next/link";
import { useLanguage } from "@/lib/language-context";

export function EmergencyBanner() {
  const { lang } = useLanguage();
  return (
    <div className="border-b border-[#b3261e]/20 bg-[#fdf0ee] text-[#6e160f]">
      <div className="page-shell flex min-h-[52px] flex-wrap items-center justify-between gap-x-4 gap-y-2 py-2 text-sm">
        <div className="flex items-center gap-2 font-medium">
          <Phone className="size-4 shrink-0 text-[#b3261e]" aria-hidden="true" />
          <span>
            {lang === "hi"
              ? "मेडिकल इमरजेंसी? तुरंत कॉल करें:"
              : "Medical emergency?"}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a
            href="tel:108"
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-[#b3261e] px-3.5 text-sm font-semibold text-white transition-colors hover:bg-[#8e1c16]"
          >
            <Phone className="size-3.5" aria-hidden="true" />
            {lang === "hi" ? "108 कॉल करें" : "Call 108"}
          </a>
          <a
            href="tel:112"
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[#b3261e]/35 bg-white px-3.5 text-sm font-semibold text-[#6e160f] transition-colors hover:bg-[#fdf0ee]"
          >
            {lang === "hi" ? "112 कॉल करें" : "Call 112"}
          </a>
          <Link
            href="/emergency"
            className="inline-flex min-h-11 items-center px-2 text-sm font-semibold text-[#6e160f] underline underline-offset-4 hover:text-[#b3261e]"
          >
            {lang === "hi" ? "नजदीकी अस्पताल" : "SOS & hospitals"}
          </Link>
        </div>
      </div>
    </div>
  );
}
