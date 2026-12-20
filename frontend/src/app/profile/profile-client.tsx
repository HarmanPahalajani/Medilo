"use client";

import type { FamilyProfileDto, PreVisitKitResponse } from "@medilo/shared";
import { CheckCircle2, ClipboardCheck, Plus, Trash2, UserRound } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { AuthGate } from "@/components/require-auth";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, PageIntro } from "@/components/ui/primitives";
import { apiFetch } from "@/lib/api";
import { useLanguage } from "@/lib/language-context";

export function ProfileClient() {
  const { lang } = useLanguage();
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
        apiFetch<FamilyProfileDto[]>("/profiles"),
        apiFetch<PreVisitKitResponse>(`/pre-visit-kit?language=${lang}`),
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
      await apiFetch<FamilyProfileDto>("/profiles", {
        method: "POST",
        body: {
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
        },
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
      await apiFetch(`/profiles/${id}`, { method: "DELETE" });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove profile.");
    }
  };

  return (
    <AuthGate next="/profile">
      <div className="page-shell space-y-8 py-8">
        <PageIntro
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
          <Card className="space-y-5 p-6">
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
                  placeholder="e.g., Amma / Self"
                  className="min-h-11 w-full rounded-xl border border-border bg-background px-3 text-sm"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label htmlFor="prof-rel" className="mb-1 block text-sm font-medium">
                    Relationship
                  </label>
                  <select
                    id="prof-rel"
                    value={relationship}
                    onChange={(e) => setRelationship(e.target.value)}
                    className="min-h-11 w-full rounded-xl border border-border bg-background px-3 text-sm"
                  >
                    <option value="self">Self</option>
                    <option value="parent">Parent</option>
                    <option value="spouse">Spouse</option>
                    <option value="child">Child</option>
                    <option value="sibling">Sibling</option>
                    <option value="other">Other</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="prof-age" className="mb-1 block text-sm font-medium">
                    Age (years)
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
                    City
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
                    Allergies (comma-separated)
                  </label>
                  <input
                    id="prof-allergies"
                    value={allergies}
                    onChange={(e) => setAllergies(e.target.value)}
                    placeholder="Penicillin, Dust"
                    className="min-h-11 w-full rounded-xl border border-border bg-background px-3 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="prof-cond" className="mb-1 block text-sm font-medium">
                    Conditions (comma-separated)
                  </label>
                  <input
                    id="prof-cond"
                    value={conditions}
                    onChange={(e) => setConditions(e.target.value)}
                    placeholder="Diabetes, BP"
                    className="min-h-11 w-full rounded-xl border border-border bg-background px-3 text-sm"
                  />
                </div>
              </div>

              <Button type="submit" loading={saving}>
                <Plus aria-hidden="true" />
                {lang === "hi" ? "प्रोफ़ाइल सहेजें" : "Save profile"}
              </Button>
            </form>

            <div className="space-y-3 pt-2">
              <h3 className="text-sm font-semibold text-muted-foreground">
                {lang === "hi" ? "सहेजी गई प्रोफ़ाइल" : "Saved profiles"} ({profiles.length})
              </h3>
              {loading ? (
                <p className="text-sm text-muted-foreground">Loading profiles...</p>
              ) : profiles.length === 0 ? (
                <p className="text-sm text-muted-foreground">No family profiles added yet.</p>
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
                          <Badge variant="outline">{p.relationship}</Badge>
                          {p.ageYears !== null && <Badge variant="neutral">{p.ageYears} yrs</Badge>}
                          {p.isPrimary && <Badge variant="success">Primary</Badge>}
                        </div>
                        {p.city && <p className="text-xs text-muted-foreground">{p.city}</p>}
                        {p.allergies.length > 0 && (
                          <p className="text-xs text-muted-foreground">
                            Allergies: {p.allergies.join(", ")}
                          </p>
                        )}
                        {p.chronicConditions.length > 0 && (
                          <p className="text-xs text-muted-foreground">
                            Conditions: {p.chronicConditions.join(", ")}
                          </p>
                        )}
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`Delete ${p.displayName}`}
                        onClick={() => void handleDelete(p.id)}
                      >
                        <Trash2 className="text-destructive" aria-hidden="true" />
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </Card>

          <Card className="space-y-4 p-6">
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
          </Card>
        </div>
      </div>
    </AuthGate>
  );
}
