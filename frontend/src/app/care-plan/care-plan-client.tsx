"use client";

import {
  ClipboardList,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import type {
  CarePlanDetail,
  CarePlanStatus,
  ProviderSummary,
} from "@medilo/shared";
import { CARE_PLAN_STATUSES } from "@medilo/shared";
import { AuthGate } from "@/components/require-auth";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { EmptyState, LoadingState, PageHeader } from "@/components/ui/primitives";
import { api, errorMessage, fieldErrorMap, isAbortError } from "@/lib/api";
import { PLAN_STATUS_LABELS } from "@/lib/care";
import { formatDateTime, formatInr } from "@/lib/format";
import { useLanguage } from "@/lib/language-context";
import { CARE_PLAN_STATUS_HI } from "@/lib/localize-data";
import { useCatalog } from "@/lib/use-catalog";
import { cn } from "@/lib/utils";
import { AppointmentsSection, ExpensesSection, RemindersSection } from "./plan-details";

export function CarePlanClient() {
  const { L } = useLanguage();
  return (
    <div className="page-shell space-y-7">
      <PageHeader
        eyebrow={L("Private care plan", "निजी केयर प्लान")}
        title={L("Your care, one step at a time", "आपकी देखभाल, एक कदम एक बार में")}
        description={L(
          "Keep appointments and tests, planned expenses and follow-up reminders together for a treatment or a family member. Only you can see this plan when you are signed in.",
          "किसी इलाज या परिवार के सदस्य के लिए अपॉइंटमेंट, जांच, योजित खर्च और फ़ॉलो-अप रिमाइंडर एक जगह रखें। लॉग इन होने पर केवल आप इसे देख सकते हैं।",
        )}
      />

      <Callout tone="info" title={L("Private planning notes, not a medical record", "निजी योजना नोट्स, मेडिकल रिकॉर्ड नहीं")}>
        <p>
          {L(
            "Your plans are visible only to your account. Add only the information needed to organise care; appointments here are reminders, not bookings with providers.",
            "आपकी योजनाएं केवल आपके खाते में दिखती हैं। देखभाल व्यवस्थित करने के लिए आवश्यक जानकारी ही जोड़ें; यहां के अपॉइंटमेंट केवल रिमाइंडर हैं, अस्पताल बुकिंग नहीं।",
          )}
        </p>
      </Callout>

      <AuthGate next="/care-plan">
        <CarePlanWorkspace />
      </AuthGate>
    </div>
  );
}

function CarePlanWorkspace() {
  const { catalog } = useCatalog();
  const { lang, L } = useLanguage();
  const hi = lang === "hi";
  const statusLabel = (s: CarePlanStatus) => (hi ? (CARE_PLAN_STATUS_HI[s] ?? PLAN_STATUS_LABELS[s]) : PLAN_STATUS_LABELS[s]);
  const [plans, setPlans] = useState<CarePlanDetail[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);
  const [creating, setCreating] = useState(false);

  const [providers, setProviders] = useState<ProviderSummary[]>([]);
  const [providersError, setProvidersError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    api
      .get<ProviderSummary[]>("/providers", { pageSize: 50, sort: "name" })
      .then((result) => {
        if (active) setProviders(result.data);
      })
      .catch((cause) => {
        if (active) setProvidersError(errorMessage(cause));
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    api
      .get<CarePlanDetail[]>("/care-plans", undefined, controller.signal)
      .then((result) => {
        setPlans(result.data);
        setSelectedId((previous) => {
          if (previous && result.data.some((plan) => plan.id === previous)) return previous;
          return result.data[0]?.id ?? null;
        });
      })
      .catch((cause) => {
        if (isAbortError(cause)) return;
        setError(errorMessage(cause));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [nonce]);

  const replacePlan = useCallback((detail: CarePlanDetail) => {
    setPlans((previous) => previous.map((plan) => (plan.id === detail.id ? detail : plan)));
  }, []);

  const refreshPlan = useCallback(
    async (planId: string) => {
      const result = await api.get<CarePlanDetail>(`/care-plans/${planId}`);
      replacePlan(result.data);
    },
    [replacePlan],
  );

  const selected = plans.find((plan) => plan.id === selectedId) ?? null;

  const handleCreated = (detail: CarePlanDetail) => {
    setPlans((previous) => [...previous, detail]);
    setSelectedId(detail.id);
    setCreating(false);
  };

  const handleDeleted = (planId: string) => {
    const remaining = plans.filter((plan) => plan.id !== planId);
    setPlans(remaining);
    setSelectedId(remaining[0]?.id ?? null);
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[19rem_minmax(0,1fr)] lg:items-start">
      {/* Plan list */}
      <aside className="space-y-3 lg:sticky lg:top-24" aria-label={L("Your care plans", "आपकी केयर प्लान")}>
        <div className="surface-card p-4">
          <div className="flex items-center justify-between gap-2 px-1">
            <h2 className="font-sans text-base font-semibold">{L("Your care plans", "आपकी केयर प्लान")}</h2>
            <Badge tone="neutral" size="sm">
              {plans.length}
            </Badge>
          </div>

          {loading && plans.length === 0 ? (
            <div className="mt-3 space-y-2" aria-hidden="true">
              <div className="h-16 animate-pulse rounded-xl bg-muted" />
              <div className="h-16 animate-pulse rounded-xl bg-muted" />
            </div>
          ) : plans.length === 0 ? (
            <p className="mt-2 px-1 text-sm leading-relaxed text-muted-foreground">
              {L(
                "No plans yet. Create one to start organising your care.",
                "अभी कोई योजना नहीं है। शुरू करने के लिए नई केयर प्लान बनाएं।",
              )}
            </p>
          ) : (
            <ul className="mt-3 space-y-1.5">
              {plans.map((plan) => {
                const active = plan.id === selectedId && !creating;
                return (
                  <li key={plan.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedId(plan.id);
                        setCreating(false);
                      }}
                      aria-current={active ? "true" : undefined}
                      className={cn(
                        "w-full rounded-xl border px-3.5 py-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        active
                          ? "border-primary/30 bg-sage"
                          : "border-transparent hover:bg-muted",
                      )}
                    >
                      <span className="flex items-start justify-between gap-2">
                        <span className="break-words text-sm font-semibold text-foreground">{plan.title}</span>
                        <Badge
                          size="sm"
                          tone={
                            plan.status === "active"
                              ? "green"
                              : plan.status === "completed"
                                ? "teal"
                                : "neutral"
                          }
                        >
                          {statusLabel(plan.status)}
                        </Badge>
                      </span>
                      <span className="mt-1 block text-xs text-muted-foreground">
                        {hi
                          ? `${plan.appointments.length} अपॉइंटमेंट · ${plan.reminders.length} रिमाइंडर · ${formatInr(plan.totals.total)}`
                          : `${plan.appointments.length} appointment${plan.appointments.length === 1 ? "" : "s"} · ${plan.reminders.length} reminder${plan.reminders.length === 1 ? "" : "s"} · ${formatInr(plan.totals.total)}`}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          <Button
            variant="outline"
            className="mt-3 w-full"
            onClick={() => {
              setCreating(true);
            }}
          >
            <Plus aria-hidden="true" />
            {L("New care plan", "नई केयर प्लान")}
          </Button>
        </div>

        <p className="px-1 text-xs leading-relaxed text-muted-foreground">
          {hi ? (
            <>
              योजनाएं आपके खाते के लिए निजी हैं। आप कभी भी{" "}
              <Link
                href="/privacy"
                className="rounded-sm font-semibold text-primary underline underline-offset-2 hover:text-primary-hover"
              >
                गोपनीयता पृष्ठ
              </Link>{" "}
              से अपना डेटा हटा सकते हैं।
            </>
          ) : (
            <>
              Plans are private to your account. You can clear all care data or delete your account from the{" "}
              <Link
                href="/privacy"
                className="rounded-sm font-semibold text-primary underline underline-offset-2 hover:text-primary-hover"
              >
                privacy page
              </Link>
              .
            </>
          )}
        </p>
      </aside>

      {/* Workspace */}
      <div className="min-w-0 space-y-5">
        {creating ? <CreatePlanForm onCreated={handleCreated} onCancel={() => setCreating(false)} /> : null}

        {loading && plans.length === 0 ? (
          <LoadingState label={L("Loading your care plans…", "आपकी केयर प्लान लोड हो रही हैं…")} />
        ) : error ? (
          <Callout tone="error" title={L("Could not load your care plans", "आपकी केयर प्लान लोड नहीं हो सकीं")}>
            <p>{error}</p>
            <Button variant="outline" size="sm" className="mt-1 self-start" onClick={() => setNonce((value) => value + 1)}>
              <RotateCcw aria-hidden="true" />
              {L("Try again", "पुनः प्रयास करें")}
            </Button>
          </Callout>
        ) : selected ? (
          <>
            <PlanHeader
              key={selected.id}
              plan={selected}
              onSaved={replacePlan}
              onDeleted={handleDeleted}
            />

            {providersError ? (
              <p className="text-xs leading-relaxed text-muted-foreground">
                {hi
                  ? `अस्पताल सूची लोड नहीं हो सकी (${providersError})। आप अभी भी अपॉइंटमेंट जोड़कर बाद में अस्पताल लिंक कर सकते हैं।`
                  : `The provider list could not be loaded (${providersError}). You can still add appointments and link a provider later.`}
              </p>
            ) : null}

            <AppointmentsSection
              key={`${selected.id}-appointments`}
              plan={selected}
              providers={providers}
              services={catalog?.services ?? []}
              onChanged={() => refreshPlan(selected.id)}
            />
            <ExpensesSection
              key={`${selected.id}-expenses`}
              plan={selected}
              onChanged={() => refreshPlan(selected.id)}
            />
            <RemindersSection
              key={`${selected.id}-reminders`}
              plan={selected}
              onChanged={() => refreshPlan(selected.id)}
            />
          </>
        ) : !creating ? (
          <EmptyState
            icon={ClipboardList}
            title={L("No care plan yet", "अभी कोई केयर प्लान नहीं")}
            description={L(
              "Create a care plan for a treatment, a family member or a health goal. Then add appointments, planned expenses and follow-up reminders as you go.",
              "किसी इलाज, परिवार के सदस्य या स्वास्थ्य लक्ष्य के लिए केयर प्लान बनाएं। फिर अपॉइंटमेंट, योजित खर्च और रिमाइंडर जोड़ें।",
            )}
            action={
              <Button onClick={() => setCreating(true)}>
                <Plus aria-hidden="true" />
                {L("Create your first care plan", "पहली केयर प्लान बनाएं")}
              </Button>
            }
          />
        ) : null}
      </div>
    </div>
  );
}

function CreatePlanForm({
  onCreated,
  onCancel,
}: {
  onCreated: (detail: CarePlanDetail) => void;
  onCancel: () => void;
}) {
  const { L } = useLanguage();
  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    const nextErrors: Record<string, string[]> = {};
    if (title.trim().length < 3) {
      nextErrors.title = [L("Give your care plan a title (at least 3 characters).", "केयर प्लान का शीर्षक दर्ज करें (कम से कम 3 अक्षर)।")];
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSaving(true);
    try {
      const result = await api.post<CarePlanDetail>("/care-plans", {
        title: title.trim(),
        notes: notes.trim() || undefined,
      });
      onCreated(result.data);
    } catch (cause) {
      const fieldErrors = fieldErrorMap(cause);
      setErrors(fieldErrors);
      if (Object.keys(fieldErrors).length === 0 || fieldErrors.formErrors) {
        setFormError(errorMessage(cause));
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="surface-card space-y-4 border-primary/25 p-5 sm:p-6" aria-labelledby="new-plan-heading">
      <h2 id="new-plan-heading" className="text-xl font-semibold">
        {L("New care plan", "नई केयर प्लान")}
      </h2>
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {formError ? (
          <Callout tone="error" title={L("Could not create the plan", "योजना नहीं बन सकी")}>
            <p>{formError}</p>
          </Callout>
        ) : null}
        <Field
          label={L("Plan title", "योजना का शीर्षक")}
          required
          error={errors.title?.[0]}
          hint={L(
            "For example: “Cataract surgery — Amma” or “Annual diabetes check-up”.",
            "उदाहरण: “मोतियाबिंद सर्जरी — माँ” या “वार्षिक शुगर जांच”।",
          )}
        >
          {(control) => (
            <Input
              {...control}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder={L("e.g. Knee replacement — Papa", "उदा. घुटने का इलाज — पिताजी")}
              maxLength={100}
              autoFocus
            />
          )}
        </Field>
        <Field label={L("Notes", "नोट्स")} optionalLabel error={errors.notes?.[0]}>
          {(control) => (
            <Textarea
              {...control}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              placeholder={L(
                "What is this plan for? Who is it for? Anything you want to remember.",
                "यह योजना किसके लिए है और क्या ध्यान रखना है?",
              )}
              maxLength={1000}
              rows={3}
            />
          )}
        </Field>
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="ghost" onClick={onCancel} disabled={saving}>
            {L("Cancel", "रद्द करें")}
          </Button>
          <Button type="submit" loading={saving}>
            {saving ? null : <Plus aria-hidden="true" />}
            {L("Create care plan", "केयर प्लान बनाएं")}
          </Button>
        </div>
      </form>
    </section>
  );
}

function PlanHeader({
  plan,
  onSaved,
  onDeleted,
}: {
  plan: CarePlanDetail;
  onSaved: (detail: CarePlanDetail) => void;
  onDeleted: (planId: string) => void;
}) {
  const { lang, L } = useLanguage();
  const hi = lang === "hi";
  const statusLabel = (s: CarePlanStatus) => (hi ? (CARE_PLAN_STATUS_HI[s] ?? PLAN_STATUS_LABELS[s]) : PLAN_STATUS_LABELS[s]);
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const handleDelete = async () => {
    setDeleting(true);
    setDeleteError(null);
    try {
      await api.delete(`/care-plans/${plan.id}`);
      onDeleted(plan.id);
    } catch (cause) {
      setDeleteError(errorMessage(cause));
      setDeleting(false);
    }
  };

  return (
    <section className="surface-card space-y-5 p-5 sm:p-6" aria-label={L("Care plan overview", "केयर प्लान सारांश")}>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge
              tone={plan.status === "active" ? "green" : plan.status === "completed" ? "teal" : "neutral"}
            >
              {statusLabel(plan.status)}
            </Badge>
            <span className="text-xs text-muted-foreground">
              {hi
                ? `बनाई गई ${formatDateTime(plan.createdAt)} · अपडेट ${formatDateTime(plan.updatedAt)}`
                : `Created ${formatDateTime(plan.createdAt)} · Updated ${formatDateTime(plan.updatedAt)}`}
            </span>
          </div>
          <h2 className="break-words text-2xl font-semibold sm:text-3xl">{plan.title}</h2>
          {plan.notes ? (
            <p className="whitespace-pre-wrap text-pretty text-sm leading-relaxed text-ink-soft">{plan.notes}</p>
          ) : (
            <p className="text-sm text-muted-foreground">
              {L(
                "No notes yet. Use “Edit plan” to add what this plan is for.",
                "अभी कोई नोट नहीं। विवरण जोड़ने के लिए “योजना संपादित करें” दबाएं।",
              )}
            </p>
          )}
        </div>

        {!editing ? (
          <div className="flex shrink-0 flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setEditing(true);
                setConfirming(false);
                setDeleteError(null);
              }}
            >
              <Pencil aria-hidden="true" />
              {L("Edit plan", "योजना संपादित करें")}
            </Button>
            {!confirming ? (
              <Button
                variant="ghost"
                size="sm"
                className="text-destructive hover:bg-destructive/5"
                onClick={() => {
                  setConfirming(true);
                  setDeleteError(null);
                }}
              >
                <Trash2 aria-hidden="true" />
                {L("Delete plan", "योजना हटाएं")}
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>

      {confirming ? (
        <div
          role="group"
          aria-label={L("Confirm deleting care plan", "केयर प्लान हटाने की पुष्टि करें")}
          className="space-y-2.5 rounded-xl border border-destructive/25 bg-destructive/5 p-4"
        >
          <p className="text-sm font-medium text-foreground">
            {hi
              ? `“${plan.title}” और उसके सभी अपॉइंटमेंट, खर्च और रिमाइंडर हटाएं?`
              : `Delete “${plan.title}” and all of its appointments, expenses and reminders?`}
          </p>
          <p className="text-xs text-muted-foreground">
            {hi
              ? `${plan.appointments.length} अपॉइंटमेंट, ${plan.expenses.length} खर्च और ${plan.reminders.length} रिमाइंडर हट जाएंगे। इसे वापस नहीं किया जा सकता।`
              : `${plan.appointments.length} appointment${plan.appointments.length === 1 ? "" : "s"}, ${plan.expenses.length} expense${plan.expenses.length === 1 ? "" : "s"} and ${plan.reminders.length} reminder${plan.reminders.length === 1 ? "" : "s"} will be removed. This cannot be undone.`}
          </p>
          {deleteError ? (
            <p role="alert" className="text-xs font-medium text-destructive">
              {deleteError}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <Button variant="danger" size="sm" loading={deleting} onClick={() => void handleDelete()}>
              {L("Yes, delete plan", "हां, योजना हटाएं")}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setConfirming(false);
                setDeleteError(null);
              }}
              disabled={deleting}
            >
              {L("Keep plan", "योजना रखें")}
            </Button>
          </div>
        </div>
      ) : null}

      {editing ? (
        <EditPlanForm
          plan={plan}
          onSaved={(detail) => {
            onSaved(detail);
            setEditing(false);
          }}
          onCancel={() => setEditing(false)}
        />
      ) : null}

      <dl className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl bg-muted p-4">
          <dt className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            <Wallet className="size-3.5" aria-hidden="true" />
            {L("Total planned cost", "कुल योजित खर्च")}
          </dt>
          <dd className="tabular mt-1 text-2xl font-semibold text-foreground">{formatInr(plan.totals.total)}</dd>
          <p className="mt-0.5 text-xs text-muted-foreground">{L("everything in this plan", "इस योजना की सभी मदें")}</p>
        </div>
        <div className="rounded-xl bg-[#e9f5ee] p-4">
          <dt className="text-xs font-semibold uppercase tracking-wide text-success">{L("Paid so far", "अब तक भुगतान")}</dt>
          <dd className="tabular mt-1 text-2xl font-semibold text-foreground">{formatInr(plan.totals.paid)}</dd>
          <p className="mt-0.5 text-xs text-muted-foreground">{L("expenses marked paid", "भुगतान चिह्नित खर्च")}</p>
        </div>
        <div className="rounded-xl bg-accent/70 p-4">
          <dt className="text-xs font-semibold uppercase tracking-wide text-accent-foreground">{L("Still planned", "शेष योजित")}</dt>
          <dd className="tabular mt-1 text-2xl font-semibold text-foreground">{formatInr(plan.totals.planned)}</dd>
          <p className="mt-0.5 text-xs text-muted-foreground">{L("expenses not yet paid", "अभी बकाया खर्च")}</p>
        </div>
      </dl>
    </section>
  );
}

function EditPlanForm({
  plan,
  onSaved,
  onCancel,
}: {
  plan: CarePlanDetail;
  onSaved: (detail: CarePlanDetail) => void;
  onCancel: () => void;
}) {
  const { lang, L } = useLanguage();
  const hi = lang === "hi";
  const statusLabel = (s: CarePlanStatus) => (hi ? (CARE_PLAN_STATUS_HI[s] ?? PLAN_STATUS_LABELS[s]) : PLAN_STATUS_LABELS[s]);
  const [title, setTitle] = useState(plan.title);
  const [notes, setNotes] = useState(plan.notes ?? "");
  const [status, setStatus] = useState<CarePlanStatus>(plan.status);
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    const nextErrors: Record<string, string[]> = {};
    if (title.trim().length < 3) {
      nextErrors.title = [L("Give your care plan a title (at least 3 characters).", "केयर प्लान का शीर्षक दर्ज करें (कम से कम 3 अक्षर)।")];
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSaving(true);
    try {
      const result = await api.patch<CarePlanDetail>(`/care-plans/${plan.id}`, {
        title: title.trim(),
        notes: notes.trim() ? notes.trim() : null,
        status,
      });
      onSaved(result.data);
    } catch (cause) {
      const fieldErrors = fieldErrorMap(cause);
      setErrors(fieldErrors);
      if (Object.keys(fieldErrors).length === 0 || fieldErrors.formErrors) {
        setFormError(errorMessage(cause));
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4 rounded-xl border border-border bg-muted/40 p-4"
      aria-label={L("Edit care plan", "केयर प्लान संपादित करें")}
      noValidate
    >
      {formError ? (
        <Callout tone="error" title={L("Could not save the plan", "योजना सहेजी नहीं जा सकी")}>
          <p>{formError}</p>
        </Callout>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_11rem]">
        <Field label={L("Plan title", "योजना का शीर्षक")} required error={errors.title?.[0]}>
          {(control) => (
            <Input
              {...control}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              maxLength={100}
              autoFocus
            />
          )}
        </Field>
        <Field label={L("Status", "स्थिति")} required error={errors.status?.[0]}>
          {(control) => (
            <Select
              {...control}
              value={status}
              onChange={(event) => setStatus(event.target.value as CarePlanStatus)}
            >
              {CARE_PLAN_STATUSES.map((option) => (
                <option key={option} value={option}>
                  {statusLabel(option)}
                </option>
              ))}
            </Select>
          )}
        </Field>
      </div>
      <Field label={L("Notes", "नोट्स")} optionalLabel error={errors.notes?.[0]}>
        {(control) => (
          <Textarea
            {...control}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            maxLength={1000}
            rows={3}
            placeholder={L("Anything you want to remember about this plan.", "इस योजना से जुड़ा कोई भी नोट।")}
          />
        )}
      </Field>
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="ghost" size="sm" onClick={onCancel} disabled={saving}>
          {L("Cancel", "रद्द करें")}
        </Button>
        <Button type="submit" size="sm" loading={saving}>
          {L("Save changes", "बदलाव सहेजें")}
        </Button>
      </div>
    </form>
  );
}
