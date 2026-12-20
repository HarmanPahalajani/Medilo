"use client";

import { Calculator, CheckCircle2, Search, Sparkles } from "lucide-react";
import ShinyText from "@/components/react-bits/ShinyText";
import { ButtonLink } from "@/components/ui/button";
import { useLanguage } from "@/lib/language-context";

export function HomeHeroCopy() {
  const { lang, t } = useLanguage();

  return (
    <div className="animate-rise space-y-6">
      <div className="inline-flex items-center gap-2 rounded-full border border-primary/15 bg-sage px-3.5 py-1.5">
        <Sparkles className="size-3.5 text-primary" aria-hidden="true" />
        <ShinyText
          text={t("brand.subtitle")}
          color="#0b574f"
          shineColor="#5fb8ab"
          speed={3.6}
          className="text-xs font-semibold uppercase tracking-[0.16em]"
          disabled={false}
        />
      </div>

      <h1 className="text-4xl font-semibold leading-[1.08] sm:text-5xl lg:text-[3.4rem]">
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

      <p className="max-w-xl text-pretty text-lg leading-relaxed text-ink-soft">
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
        {["Live map-source search", "English & हिंदी", "No invented prices"].map((item) => (
          <li key={item} className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="size-4 text-primary" aria-hidden="true" />
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}
