"use client";

import type { BillAuditDto, ReportSummaryDto } from "@medilo/shared";
import { AlertTriangle, FileSpreadsheet, FileText, ShieldCheck } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { AuthGate } from "@/components/require-auth";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/primitives";
import { api } from "@/lib/api";
import { formatInr } from "@/lib/format";
import { useLanguage } from "@/lib/language-context";
import { localizeCity } from "@/lib/localize-data";

const REPORT_TYPE_HI: Record<string, string> = {
  lab_report: "लैब रिपोर्ट",
  discharge_summary: "डिस्चार्ज सारांश",
  prescription: "पर्ची",
  other: "अन्य",
};

const REPORT_TYPE_EN: Record<string, string> = {
  lab_report: "Lab report",
  discharge_summary: "Discharge summary",
  prescription: "Prescription",
  other: "Other",
};

export function BillReviewClient() {
  const { lang } = useLanguage();
  const hi = lang === "hi";
  const [audits, setAudits] = useState<BillAuditDto[]>([]);
  const [reports, setReports] = useState<ReportSummaryDto[]>([]);
  const [error, setError] = useState<string | null>(null);

  const [providerName, setProviderName] = useState("");
  const [city, setCity] = useState("Jaipur");
  const [totalBilled, setTotalBilled] = useState("18500");
  const [billText, setBillText] = useState(
    "Specialist Consultation 800\nDiagnostics & Lab 3200\nProcedure Package 14500",
  );
  const [consentShare, setConsentShare] = useState(false);
  const [auditing, setAuditing] = useState(false);

  const [reportText, setReportText] = useState("");
  const [reportType, setReportType] = useState<"lab_report" | "discharge_summary">("lab_report");
  const [summarizing, setSummarizing] = useState(false);

  const loadAll = useCallback(async () => {
    try {
      const [bRes, rRes] = await Promise.all([
        api.get<BillAuditDto[]>("/bills"),
        api.get<ReportSummaryDto[]>("/reports"),
      ]);
      setAudits(bRes.data);
      setReports(rRes.data);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : hi
            ? "रिकॉर्ड लोड नहीं हो सके।"
            : "Could not load records.",
      );
    }
  }, [hi]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleAudit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuditing(true);
    setError(null);
    try {
      await api.post<BillAuditDto>("/bills/audit", {
        providerNameRaw: providerName.trim() || null,
        city: city.trim() || null,
        totalBilledInr: Number(totalBilled) || 0,
        rawText: billText,
        consentToAnonymizedShare: consentShare,
        language: lang,
      });
      await loadAll();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : hi
            ? "बिल जांच विफल रही।"
            : "Bill audit failed.",
      );
    } finally {
      setAuditing(false);
    }
  };

  const handleSummarize = async (e: React.FormEvent) => {
    e.preventDefault();
    if (reportText.trim().length < 15) {
      setError(
        hi
          ? "कृपया अपनी रिपोर्ट से कम से कम 15 अक्षर पेस्ट करें।"
          : "Paste at least 15 characters from your report.",
      );
      return;
    }
    setSummarizing(true);
    setError(null);
    try {
      await api.post<ReportSummaryDto>("/reports/summarize", {
        reportType,
        rawText: reportText,
        language: lang,
      });
      setReportText("");
      await loadAll();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : hi
            ? "रिपोर्ट सारांश तैयार नहीं हो सका।"
            : "Report summary failed.",
      );
    } finally {
      setSummarizing(false);
    }
  };

  return (
    <AuthGate next="/bill-review">
      <div className="page-shell space-y-8 py-8">
        <PageHeader
          eyebrow={hi ? "बिल और रिपोर्ट समीक्षा" : "Bill & Report Review"}
          title={
            hi
              ? "अस्पताल बिल ऑडिट और रिपोर्ट सारांश"
              : "Hospital Bill Audit & Bilingual Report Summarizer"
          }
          description={
            hi
              ? "सहेजने से पहले निजी जानकारी (आधार, पैन, फ़ोन, ईमेल) अपने आप हटा दी जाती है। सारांश केवल जानकारी के लिए हैं — चिकित्सा निदान नहीं।"
              : "PII (Aadhaar, PAN, phone, email) is automatically scrubbed before saving. Summaries are informational only — not a medical diagnosis."
          }
        />

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive"
          >
            {error}
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-2">
          <section className="space-y-4 rounded-2xl border border-border bg-card p-6 shadow-sm">
            <div className="flex items-center gap-2">
              <FileSpreadsheet className="size-5 text-primary" aria-hidden="true" />
              <h2 className="font-display text-lg font-semibold">
                {hi ? "अस्पताल बिल जांचें" : "Audit Hospital Bill"}
              </h2>
            </div>

            <form onSubmit={handleAudit} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-3">
                <input
                  aria-label={hi ? "अस्पताल का नाम" : "Provider name"}
                  placeholder={hi ? "अस्पताल / क्लिनिक" : "Hospital / clinic"}
                  value={providerName}
                  onChange={(e) => setProviderName(e.target.value)}
                  className="min-h-11 rounded-xl border border-border bg-background px-3 text-sm"
                />
                <input
                  aria-label={hi ? "शहर" : "City"}
                  placeholder={hi ? "शहर" : "City"}
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="min-h-11 rounded-xl border border-border bg-background px-3 text-sm"
                />
                <input
                  aria-label={hi ? "कुल बिल राशि (₹)" : "Total billed INR"}
                  type="number"
                  min={0}
                  value={totalBilled}
                  onChange={(e) => setTotalBilled(e.target.value)}
                  className="min-h-11 rounded-xl border border-border bg-background px-3 text-sm"
                />
              </div>

              <textarea
                aria-label={hi ? "बिल की मदें" : "Bill line items"}
                rows={4}
                value={billText}
                onChange={(e) => setBillText(e.target.value)}
                placeholder={
                  hi
                    ? "बिल की मदें पेस्ट करें (जैसे: परामर्श 800)"
                    : "Paste line items (e.g. Consultation 800)"
                }
                className="w-full rounded-xl border border-border bg-background p-3 text-sm"
              />

              <label className="flex min-h-11 items-center gap-2 text-xs text-muted-foreground">
                <input
                  type="checkbox"
                  checked={consentShare}
                  onChange={(e) => setConsentShare(e.target.checked)}
                />
                {hi
                  ? "गुमनाम मूल्य तुलना के लिए डेटा साझा करने की सहमति (वैकल्पिक)"
                  : "Consent to anonymised price aggregation (optional)"}
              </label>

              <Button type="submit" loading={auditing}>
                <ShieldCheck aria-hidden="true" />
                {hi ? "बिल जांच चलाएं" : "Run Bill Audit"}
              </Button>
            </form>

            <div className="space-y-3 pt-2">
              {audits.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  {hi ? "अभी तक कोई बिल जांच दर्ज नहीं है।" : "No bill audits saved yet."}
                </p>
              ) : (
                audits.map((a) => (
                  <div key={a.id} className="rounded-xl border border-border bg-background p-3.5 text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold">
                        {a.providerNameRaw ?? (hi ? "अस्पताल बिल" : "Hospital Bill")} (
                        {a.city ? localizeCity(a.city, lang) : hi ? "भारत" : "India"})
                      </span>
                      <Badge tone="teal">{formatInr(a.totalBilledInr)}</Badge>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {hi
                        ? `${a.extractedItems.length} मदें · निजी जानकारी हटाई गई`
                        : `${a.extractedItems.length} line items · PII scrubbed`}
                    </p>
                  </div>
                ))
              )}
            </div>
          </section>

          <section className="space-y-4 rounded-2xl border border-border bg-card p-6 shadow-sm">
            <div className="flex items-center gap-2">
              <FileText className="size-5 text-primary" aria-hidden="true" />
              <h2 className="font-display text-lg font-semibold">
                {hi ? "लैब / डिस्चार्ज रिपोर्ट का सरल सारांश" : "Summarize Lab / Discharge Report"}
              </h2>
            </div>

            <form onSubmit={handleSummarize} className="space-y-3">
              <select
                aria-label={hi ? "रिपोर्ट का प्रकार" : "Report type"}
                value={reportType}
                onChange={(e) => setReportType(e.target.value as "lab_report" | "discharge_summary")}
                className="min-h-11 w-full rounded-xl border border-border bg-background px-3 text-sm"
              >
                <option value="lab_report">{hi ? "लैब रिपोर्ट" : "Lab Report"}</option>
                <option value="discharge_summary">{hi ? "डिस्चार्ज सारांश" : "Discharge Summary"}</option>
              </select>

              <textarea
                aria-label={hi ? "रिपोर्ट का टेक्स्ट" : "Report text"}
                rows={5}
                value={reportText}
                onChange={(e) => setReportText(e.target.value)}
                placeholder={
                  hi
                    ? "लैब या डिस्चार्ज रिपोर्ट का टेक्स्ट पेस्ट करें (निजी नंबर अपने आप छिपा दिए जाएंगे)…"
                    : "Paste lab or discharge text (personal IDs are automatically redacted)..."
                }
                className="w-full rounded-xl border border-border bg-background p-3 text-sm"
              />

              <Button type="submit" loading={summarizing}>
                {hi ? "सरल हिंदी/अंग्रेज़ी सारांश बनाएं" : "Generate Plain EN/HI Summary"}
              </Button>
            </form>

            <div className="space-y-3 pt-2">
              {reports.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  {hi ? "अभी तक कोई रिपोर्ट सारांश सहेजा नहीं गया है।" : "No report summaries saved yet."}
                </p>
              ) : (
                reports.map((r) => (
                  <div
                    key={r.id}
                    className="space-y-2 rounded-xl border border-border bg-background p-3.5 text-sm"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <Badge tone="outline">
                        {hi
                          ? (REPORT_TYPE_HI[r.reportType] ?? r.reportType)
                          : (REPORT_TYPE_EN[r.reportType] ?? r.reportType.replace("_", " "))}
                      </Badge>
                      {r.redFlagsDetected && (
                        <Badge tone="red">
                          <AlertTriangle aria-hidden="true" />
                          {hi ? "तुरंत डॉक्टर को दिखाएं" : "Urgent review advised"}
                        </Badge>
                      )}
                    </div>
                    <p>{hi ? r.plainSummaryHi : r.plainSummaryEn}</p>
                    <p className="text-xs text-muted-foreground">
                      {hi
                        ? "यह सारांश केवल सामान्य जानकारी के लिए है — किसी बीमारी का निदान नहीं। रिपोर्ट हमेशा डॉक्टर से जांच कराएं।"
                        : r.disclaimer}
                    </p>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      </div>
    </AuthGate>
  );
}
