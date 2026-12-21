"use client";

import type { SchemeMatchResponse } from "@medilo/shared";
import { ExternalLink, ShieldCheck } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/primitives";
import { api } from "@/lib/api";
import { formatInr } from "@/lib/format";
import { useLanguage } from "@/lib/language-context";

export function SchemesClient() {
  const { lang } = useLanguage();
  const [ageYears, setAgeYears] = useState("45");
  const [state, setState] = useState("Rajasthan");
  const [annualIncome, setAnnualIncome] = useState("200000");
  const [isBpl, setIsBpl] = useState(false);
  const [isCentralGovt, setIsCentralGovt] = useState(false);
  const [isEsi, setIsEsi] = useState(false);
  const [result, setResult] = useState<SchemeMatchResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const runMatch = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.post<SchemeMatchResponse>("/schemes/match", {
        ageYears: Number(ageYears) || 35,
        state: state.trim() || undefined,
        annualHouseholdIncomeInr: annualIncome ? Number(annualIncome) : undefined,
        isBplOrRationCardHolder: isBpl,
        isCentralGovtEmployeeOrPensioner: isCentralGovt,
        isEsiCoveredWorker: isEsi,
      });
      setResult(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not check scheme eligibility.");
    } finally {
      setLoading(false);
    }
  }, [ageYears, annualIncome, isBpl, isCentralGovt, isEsi, state]);

  useEffect(() => {
    void runMatch();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleMatch = async (e: React.FormEvent) => {
    e.preventDefault();
    await runMatch();
  };

  const formattedIncome = annualIncome && Number.isFinite(Number(annualIncome))
    ? formatInr(Number(annualIncome))
    : "—";

  return (
    <div className="page-shell space-y-8 py-8">
      <PageHeader
        eyebrow={lang === "hi" ? "सरकारी स्वास्थ्य योजनाएं" : "Govt schemes"}
        title={
          lang === "hi"
            ? "जानें कि आपका परिवार मुफ्त या कम खर्च इलाज के योग्य है या नहीं"
            : "Check which government health schemes your family can use"
        }
        description={
          lang === "hi"
            ? "PM-JAY, आयुष्मान वय वंदना (70+), CGHS और ESIC की पात्रता और जरूरी दस्तावेज देखें।"
            : "Check Ayushman Bharat PM-JAY, 70+ Vaya Vandana, CGHS, and ESIC eligibility with official portal links."
        }
      />

      <section className="rounded-2xl border border-border bg-card p-6 shadow-sm">
        <form onSubmit={handleMatch} className="grid gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="sch-age" className="mb-1 block text-sm font-medium">
              Patient Age (years)
            </label>
            <input
              id="sch-age"
              type="number"
              min={0}
              max={120}
              value={ageYears}
              onChange={(e) => setAgeYears(e.target.value)}
              className="min-h-11 w-full rounded-xl border border-border bg-background px-3 text-sm"
            />
          </div>
          <div>
            <label htmlFor="sch-state" className="mb-1 block text-sm font-medium">
              State
            </label>
            <input
              id="sch-state"
              value={state}
              onChange={(e) => setState(e.target.value)}
              className="min-h-11 w-full rounded-xl border border-border bg-background px-3 text-sm"
            />
          </div>
          <div>
            <label htmlFor="sch-income" className="mb-1 block text-sm font-medium">
              Annual household income ({formattedIncome})
            </label>
            <input
              id="sch-income"
              type="number"
              min={0}
              value={annualIncome}
              onChange={(e) => setAnnualIncome(e.target.value)}
              className="tabular min-h-11 w-full rounded-xl border border-input bg-background px-3 text-base"
            />
          </div>

          <label className="flex min-h-11 items-center gap-2 text-sm">
            <input type="checkbox" checked={isBpl} onChange={(e) => setIsBpl(e.target.checked)} />
            BPL / Ration card holder
          </label>
          <label className="flex min-h-11 items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={isCentralGovt}
              onChange={(e) => setIsCentralGovt(e.target.checked)}
            />
            Central Govt employee / pensioner
          </label>
          <label className="flex min-h-11 items-center gap-2 text-sm">
            <input type="checkbox" checked={isEsi} onChange={(e) => setIsEsi(e.target.checked)} />
            ESIC covered worker
          </label>

          <div className="sm:col-span-3">
            <Button type="submit" loading={loading}>
              <ShieldCheck aria-hidden="true" />
              Check Eligible Schemes
            </Button>
          </div>
        </form>
      </section>

      {error && <p className="text-sm text-destructive">{error}</p>}

      {result && (
        <div className="space-y-4">
          <p className="text-xs text-muted-foreground">{result.disclaimer}</p>
          <div className="grid gap-4 md:grid-cols-2">
            {result.matches.map((m) => (
              <section key={m.code} className="flex flex-col justify-between gap-3 rounded-2xl border border-border bg-card p-5 shadow-sm">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="font-display text-base font-semibold">
                      {lang === "hi" ? m.nameHi : m.name}
                    </h2>
                    <Badge
                      tone={
                        m.eligibilityStatus === "likely_eligible"
                          ? "green"
                          : m.eligibilityStatus === "check_criteria"
                            ? "amber"
                            : "neutral"
                      }
                    >
                      {m.eligibilityStatus.replace("_", " ")}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {m.authority}
                    {m.maxAnnualCoverInr ? ` · Up to ${formatInr(m.maxAnnualCoverInr)}/yr` : ""}
                  </p>
                  <ul className="list-disc space-y-1 pl-4 text-xs">
                    {m.reasons.map((r) => (
                      <li key={r}>{r}</li>
                    ))}
                  </ul>
                  <p className="text-xs text-muted-foreground">
                    <strong>Docs:</strong> {m.requiredDocuments.join(", ")}
                  </p>
                </div>
                <a
                  href={m.officialUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-primary hover:underline"
                >
                  Official portal <ExternalLink className="size-3.5" aria-hidden="true" />
                </a>
              </section>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
