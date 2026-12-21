"use client";

import { Calculator, CheckCircle2, Search } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { useLanguage } from "@/lib/language-context";

export function HomeHeroCopy() {
  const { lang, t } = useLanguage();

  return (
    <div className="space-y-6">
      <p className="inline-flex min-h-9 items-center rounded-full border border-primary/15 bg-secondary px-3.5 text-sm font-semibold text-primary">
        {t("brand.subtitle")}
      </p>

      <h1 className="text-[2.25rem] font-bold leading-[1.12] tracking-[-0.02em] text-foreground md:text-[2.625rem] md:leading-[1.18]">
        {lang === "hi" ? (
          <>
            सही इलाज खोजें।
            <br />
            संभावित खर्च जानें।
            <span className="block text-primary">सही योजना के साथ आगे बढ़ें।</span>
          </>
        ) : (
          <>
            Find the right care.
            <br />
            Know the likely cost.
            <span className="block text-primary">Move forward with a plan.</span>
          </>
        )}
      </h1>

      <p className="max-w-[68ch] text-pretty text-base leading-relaxed text-ink-soft sm:text-[1.0625rem]">
        {t("hero.subtitle")}
      </p>

      <div className="flex flex-wrap gap-3">
        <ButtonLink href="/providers" size="lg">
          <Search aria-hidden="true" />
          {t("hero.ctaPrimary")}
        </ButtonLink>
        <ButtonLink href="/estimator" variant="outline" size="lg">
          <Calculator aria-hidden="true" />
          {t("hero.ctaSecondary")}
        </ButtonLink>
      </div>

      <ul className="flex flex-wrap gap-x-5 gap-y-2 pt-1 text-sm text-ink-soft">
        {(lang === "hi"
          ? ["लाइव मैप-स्रोत खोज", "English व हिंदी", "कोई मनगढ़ंत शुल्क नहीं"]
          : ["Live map-source search", "English & हिंदी", "No invented prices"]
        ).map((item) => (
          <li key={item} className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="size-4 text-primary" aria-hidden="true" />
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}
