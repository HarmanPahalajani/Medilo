"use client";

import type { FamilyProfileDto, PreVisitKitResponse } from "@medilo/shared";
import { CheckCircle2, ClipboardCheck, Plus, Trash2, UserRound } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { AuthGate } from "@/components/require-auth";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/primitives";
import { api } from "@/lib/api";
import { useLanguage } from "@/lib/language-context";
import { localizeCity } from "@/lib/localize-data";

const RELATIONSHIP_HI: Record<string, string> = {
  self: "स्वयं",
  parent: "माता-पिता",
  spouse: "जीवनसाथी",
  child: "बच्चा",
  sibling: "भाई-बहन",
  other: "अन्य",
};

export function ProfileClient() {
  const { lang, L } = useLanguage();
  const hi = lang === "hi";
  const [profiles, setProfiles] = useState<FamilyProfileDto[]>([]);
  const [kit, setKit] = useState<PreVisitKitResponse | null>(null);
  const [checkedItems, setCheckedItems] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [displayName, setDisplayName] = useState("");
  const [relationship, setRelationship] = useState("self");
  const [ageYears, setAgeYears] = useState("");
  const [city, setCity] = useState("Jaipur");
  const [allergies, setAllergies] = useState("");
  const [conditions, setConditions] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [profRes, kitRes] = await Promise.all([
        api.get<FamilyProfileDto[]>("/profiles"),
        api.get<PreVisitKitResponse>("/pre-visit-kit", { language: lang }),
      ]);
      setProfiles(profRes.data);
      setKit(kitRes.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load profiles.");
    } finally {
      setLoading(false);
    }
  }, [lang]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!displayName.trim()) return;
    setSaving(true);
    setError(null);
    try {
      await api.post<FamilyProfileDto>("/profiles", {
        displayName: displayName.trim(),
        relationship,
        ageYears: ageYears ? Number(ageYears) : null,
        city: city.trim() || null,
        allergies: allergies
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        chronicConditions: conditions
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        isPrimary: profiles.length === 0,
      });
      setDisplayName("");
      setAgeYears("");
      setAllergies("");
      setConditions("");
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save profile.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await api.delete(`/profiles/${id}`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove profile.");
    }
  };

  return (
    <AuthGate next="/profile">
      <div className="page-shell space-y-8 py-8">
        <PageHeader
          eyebrow={lang === "hi" ? "परिवार प्रोफ़ाइल" : "Family Care Profiles"}
          title={
            lang === "hi"
              ? "परिवार के सदस्य और विज़िट तैयारी किट"
              : "Family Profiles & Pre-Visit Kit"
          }
          description={
            lang === "hi"
              ? "अपने और परिवार के सदस्यों के लिए निजी एलर्जी, पुरानी बीमारियाँ और विज़िट से पहले की चेकलिस्ट सुरक्षित रखें।"
              : "Keep private care profiles for yourself and family members, paired with a bilingual pre-visit checklist."
          }
        />

        {error && (
          <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
            {error}
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-2">
          <section className="space-y-5 rounded-2xl border border-border bg-card p-6 shadow-sm">
            <div className="flex items-center gap-2">
              <UserRound className="size-5 text-primary" aria-hidden="true" />
              <h2 className="font-display text-lg font-semibold">
                {lang === "hi" ? "नया सदस्य जोड़ें" : "Add family member"}
              </h2>
            </div>

            <form onSubmit={handleCreate} className="space-y-3">
              <div>
                <label htmlFor="prof-name" className="mb-1 block text-sm font-medium">
                  {lang === "hi" ? "नाम" : "Name"}
                </label>
                <input
                  id="prof-name"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder={L("e.g., Amma / Self", "उदा. माँ / स्वयं")}
                  className="min-h-11 w-full rounded-xl border border-border bg-background px-3 text-sm"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label htmlFor="prof-rel" className="mb-1 block text-sm font-medium">
                    {L("Relationship", "रिश्ता")}
                  </label>
                  <select
                    id="prof-rel"
                    value={relationship}
                    onChange={(e) => setRelationship(e.target.value)}
                    className="min-h-11 w-full rounded-xl border border-border bg-background px-3 text-sm"
                  >
                    <option value="self">{L("Self", "स्वयं")}</option>
                    <option value="parent">{L("Parent", "माता-पिता")}</option>
                    <option value="spouse">{L("Spouse", "जीवनसाथी")}</option>
                    <option value="child">{L("Child", "बच्चा")}</option>
                    <option value="sibling">{L("Sibling", "भाई-बहन")}</option>
                    <option value="other">{L("Other", "अन्य")}</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="prof-age" className="mb-1 block text-sm font-medium">
                    {L("Age (years)", "आयु (वर्ष)")}
                  </label>
                  <input
                    id="prof-age"
                    type="number"
                    min={0}
                    max={120}
                    value={ageYears}
                    onChange={(e) => setAgeYears(e.target.value)}
                    placeholder="62"
                    className="min-h-11 w-full rounded-xl border border-border bg-background px-3 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="prof-city" className="mb-1 block text-sm font-medium">
                    {L("City", "शहर")}
                  </label>
                  <input
                    id="prof-city"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="min-h-11 w-full rounded-xl border border-border bg-background px-3 text-sm"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="prof-allergies" className="mb-1 block text-sm font-medium">
                    {L("Allergies (comma-separated)", "एलर्जी (कॉमा से अलग लिखें)")}
                  </label>
                  <input
                    id="prof-allergies"
                    value={allergies}
                    onChange={(e) => setAllergies(e.target.value)}
                    placeholder={L("Penicillin, Dust", "पेनिसिलिन, धूल")}
                    className="min-h-11 w-full rounded-xl border border-border bg-background px-3 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="prof-cond" className="mb-1 block text-sm font-medium">
                    {L("Conditions (comma-separated)", "बीमारियाँ (कॉमा से अलग लिखें)")}
                  </label>
                  <input
                    id="prof-cond"
                    value={conditions}
                    onChange={(e) => setConditions(e.target.value)}
                    placeholder={L("Diabetes, BP", "शुगर, बीपी")}
                    className="min-h-11 w-full rounded-xl border border-border bg-background px-3 text-sm"
                  />
                </div>
              </div>

              <Button type="submit" loading={saving}>
                <Plus aria-hidden="true" />
                {L("Save profile", "प्रोफ़ाइल सहेजें")}
              </Button>
            </form>

            <div className="space-y-3 pt-2">
              <h3 className="text-sm font-semibold text-muted-foreground">
                {L("Saved profiles", "सहेजी गई प्रोफ़ाइल")} ({profiles.length})
              </h3>
              {loading ? (
                <p className="text-sm text-muted-foreground">{L("Loading profiles…", "प्रोफ़ाइल लोड हो रही हैं…")}</p>
              ) : profiles.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  {L("No family profiles added yet.", "अभी कोई पारिवारिक प्रोफ़ाइल नहीं जोड़ी गई है।")}
                </p>
              ) : (
                <ul className="space-y-2.5">
                  {profiles.map((p) => (
                    <li
                      key={p.id}
                      className="flex items-start justify-between gap-3 rounded-xl border border-border bg-background p-3.5"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-medium">{p.displayName}</span>
                          <Badge tone="outline">
                            {hi ? (RELATIONSHIP_HI[p.relationship] ?? p.relationship) : p.relationship}
                          </Badge>
                          {p.ageYears !== null && (
                            <Badge tone="neutral">{hi ? `${p.ageYears} वर्ष` : `${p.ageYears} yrs`}</Badge>
                          )}
                          {p.isPrimary && <Badge tone="green">{L("Primary", "मुख्य")}</Badge>}
                        </div>
                        {p.city && <p className="text-xs text-muted-foreground">{localizeCity(p.city, lang)}</p>}
                        {p.allergies.length > 0 && (
                          <p className="text-xs text-muted-foreground">
                            {L("Allergies:", "एलर्जी:")} {p.allergies.join(", ")}
                          </p>
                        )}
                        {p.chronicConditions.length > 0 && (
                          <p className="text-xs text-muted-foreground">
                            {L("Conditions:", "बीमारियाँ:")} {p.chronicConditions.join(", ")}
                          </p>
                        )}
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`${L("Delete", "हटाएं")} ${p.displayName}`}
                        onClick={() => void handleDelete(p.id)}
                      >
                        <Trash2 className="text-destructive" aria-hidden="true" />
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>

          <section className="space-y-4 rounded-2xl border border-border bg-card p-6 shadow-sm">
            <div className="flex items-center gap-2">
              <ClipboardCheck className="size-5 text-primary" aria-hidden="true" />
              <h2 className="font-display text-lg font-semibold">
                {lang === "hi" ? "विज़िट पूर्व तैयारी किट" : "Pre-Visit Preparation Kit"}
              </h2>
            </div>
            {kit && (
              <>
                <p className="text-xs text-muted-foreground">{kit.disclaimer}</p>
                <ul className="space-y-2.5">
                  {kit.items.map((item) => {
                    const checked = Boolean(checkedItems[item.id]);
                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() =>
                            setCheckedItems((prev) => ({ ...prev, [item.id]: !prev[item.id] }))
                          }
                          className="flex min-h-11 w-full items-start gap-3 rounded-xl border border-border bg-background p-3 text-left text-sm transition hover:bg-muted"
                        >
                          <CheckCircle2
                            className={`mt-0.5 size-5 shrink-0 ${
                              checked ? "text-primary" : "text-muted-foreground/40"
                            }`}
                            aria-hidden="true"
                          />
                          <span className={checked ? "line-through text-muted-foreground" : ""}>
                            {lang === "hi" ? item.labelHi : item.labelEn}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
          </section>
        </div>
      </div>
    </AuthGate>
  );
}
