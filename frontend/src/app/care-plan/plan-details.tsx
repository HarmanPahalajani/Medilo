"use client";

import {
  BellRing,
  Building2,
  CalendarPlus,
  Check,
  Clock,
  Plus,
  ReceiptText,
  Trash2,
  X,
} from "lucide-react";
import { useState, type FormEvent, type ReactNode } from "react";
import type {
  AppointmentDto,
  AppointmentStatus,
  CarePlanDetail,
  ExpenseCategory,
  ExpenseDto,
  ExpenseStatus,
  ProviderSummary,
  ReminderDto,
  ServiceDto,
} from "@swasthya/shared";
import { EXPENSE_CATEGORIES, EXPENSE_STATUSES } from "@swasthya/shared";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { api, errorMessage, fieldErrorMap } from "@/lib/api";
import {
  APPOINTMENT_STATUS_LABELS,
  EXPENSE_CATEGORY_LABELS_WITH_OTHER,
  EXPENSE_STATUS_LABELS,
} from "@/lib/care";
import { formatDateTime, formatInr, toDateTimeLocalValue } from "@/lib/format";
import { cn } from "@/lib/utils";

function defaultTomorrowAtTen(): string {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  date.setHours(10, 0, 0, 0);
  return toDateTimeLocalValue(date);
}

function SectionShell({
  icon,
  title,
  count,
  description,
  addLabel,
  adding,
  onToggleAdd,
  children,
}: {
  icon: ReactNode;
  title: string;
  count: number;
  description: string;
  addLabel: string;
  adding: boolean;
  onToggleAdd: () => void;
  children: ReactNode;
}) {
  return (
    <section className="surface-card overflow-hidden" aria-label={title}>
      <div className="flex flex-col gap-3 border-b border-border bg-muted/40 p-5 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <h3 className="flex items-center gap-2 font-sans text-lg font-semibold text-foreground">
            <span className="text-primary">{icon}</span>
            {title}
            <Badge tone="neutral" size="sm">
              {count}
            </Badge>
          </h3>
          <p className="text-sm leading-relaxed text-ink-soft">{description}</p>
        </div>
        <Button
          variant={adding ? "outline" : "primary"}
          size="sm"
          onClick={onToggleAdd}
          aria-expanded={adding}
          className="shrink-0 self-start"
        >
          {adding ? <X aria-hidden="true" /> : <Plus aria-hidden="true" />}
          {adding ? "Close form" : addLabel}
        </Button>
      </div>
      <div className="space-y-4 p-4 sm:p-5">{children}</div>
    </section>
  );
}

function DeleteControls({
  confirming,
  busy,
  onAsk,
  onCancel,
  onConfirm,
  entityLabel,
}: {
  confirming: boolean;
  busy: boolean;
  onAsk: () => void;
  onCancel: () => void;
  onConfirm: () => void;
  entityLabel: string;
}) {
  if (confirming) {
    return (
      <div className="flex shrink-0 flex-wrap items-center gap-1.5" role="group" aria-label={`Confirm delete ${entityLabel}`}>
        <Button variant="danger" size="sm" loading={busy} onClick={onConfirm}>
          Delete
        </Button>
        <Button variant="ghost" size="sm" onClick={onCancel} disabled={busy}>
          Cancel
        </Button>
      </div>
    );
  }
  return (
    <Button
      variant="ghost"
      size="sm"
      className="shrink-0 px-2.5 text-muted-foreground hover:text-destructive"
      onClick={onAsk}
      aria-label={`Delete ${entityLabel}`}
      title={`Delete ${entityLabel}`}
    >
      <Trash2 aria-hidden="true" />
    </Button>
  );
}

/* ----------------------------- Appointments ----------------------------- */

export function AppointmentsSection({
  plan,
  providers,
  services,
  onChanged,
}: {
  plan: CarePlanDetail;
  providers: ProviderSummary[];
  services: ServiceDto[];
  onChanged: () => Promise<void>;
}) {
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState("");
  const [scheduledAt, setScheduledAt] = useState(defaultTomorrowAtTen);
  const [providerId, setProviderId] = useState("");
  const [serviceId, setServiceId] = useState("");
  const [notes, setNotes] = useState("");
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);

  const resetForm = () => {
    setTitle("");
    setScheduledAt(defaultTomorrowAtTen());
    setProviderId("");
    setServiceId("");
    setNotes("");
    setErrors({});
    setFormError(null);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    const nextErrors: Record<string, string[]> = {};
    if (title.trim().length < 2) nextErrors.title = ["Enter an appointment or test name."];
    if (!scheduledAt || Number.isNaN(new Date(scheduledAt).getTime())) {
      nextErrors.scheduledAt = ["Choose a date and time."];
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSaving(true);
    try {
      await api.post<AppointmentDto>(`/care-plans/${plan.id}/appointments`, {
        title: title.trim(),
        scheduledAt: new Date(scheduledAt).toISOString(),
        providerId: providerId || null,
        serviceId: serviceId || null,
        notes: notes.trim() || undefined,
      });
      await onChanged();
      resetForm();
      setAdding(false);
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

  const changeStatus = async (appointment: AppointmentDto, status: AppointmentStatus) => {
    setBusyId(appointment.id);
    setActionError(null);
    try {
      await api.patch<AppointmentDto>(`/appointments/${appointment.id}`, { status });
      await onChanged();
    } catch (cause) {
      setActionError(errorMessage(cause));
    } finally {
      setBusyId(null);
    }
  };

  const removeAppointment = async (appointmentId: string) => {
    setBusyId(appointmentId);
    setActionError(null);
    try {
      await api.delete(`/appointments/${appointmentId}`);
      setConfirmId(null);
      await onChanged();
    } catch (cause) {
      setActionError(errorMessage(cause));
    } finally {
      setBusyId(null);
    }
  };

  const appointmentOrder: AppointmentStatus[] = ["planned", "completed", "cancelled"];

  return (
    <SectionShell
      icon={<CalendarPlus className="size-5" aria-hidden="true" />}
      title="Appointments & tests"
      count={plan.appointments.length}
      description="Visits, scans and tests you are planning. Update the status as things progress."
      addLabel="Add appointment"
      adding={adding}
      onToggleAdd={() => {
        if (adding) {
          setAdding(false);
          resetForm();
        } else {
          setAdding(true);
        }
      }}
    >
      {actionError ? (
        <Callout tone="error" title="Could not update appointments">
          <p>{actionError}</p>
        </Callout>
      ) : null}

      {adding ? (
        <form onSubmit={handleSubmit} className="space-y-4 rounded-xl border border-border bg-muted/40 p-4" noValidate>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Appointment or test" required error={errors.title?.[0]} className="sm:col-span-2">
              {(control) => (
                <Input
                  {...control}
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  placeholder="e.g. Cardiology consultation"
                  maxLength={120}
                />
              )}
            </Field>
            <Field label="Date and time" required error={errors.scheduledAt?.[0]}>
              {(control) => (
                <Input
                  {...control}
                  type="datetime-local"
                  value={scheduledAt}
                  onChange={(event) => setScheduledAt(event.target.value)}
                />
              )}
            </Field>
            <Field label="Provider" optionalLabel error={errors.providerId?.[0]}>
              {(control) => (
                <Select {...control} value={providerId} onChange={(event) => setProviderId(event.target.value)}>
                  <option value="">Not linked to a provider</option>
                  {providers.map((provider) => (
                    <option key={provider.id} value={provider.id}>
                      {provider.name} — {provider.city}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            <Field label="Service" optionalLabel error={errors.serviceId?.[0]}>
              {(control) => (
                <Select {...control} value={serviceId} onChange={(event) => setServiceId(event.target.value)}>
                  <option value="">Not linked to a service</option>
                  {services.map((service) => (
                    <option key={service.id} value={service.id}>
                      {service.name}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            <Field label="Notes" optionalLabel error={errors.notes?.[0]} className="sm:col-span-2">
              {(control) => (
                <Textarea
                  {...control}
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  placeholder="Questions to ask, documents to carry, fasting instructions…"
                  maxLength={1000}
                  rows={2}
                />
              )}
            </Field>
          </div>
          {formError ? (
            <p role="alert" className="text-sm font-medium text-destructive">
              {formError}
            </p>
          ) : null}
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setAdding(false);
                resetForm();
              }}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button type="submit" size="sm" loading={saving}>
              {saving ? null : <Plus aria-hidden="true" />}
              Add appointment
            </Button>
          </div>
        </form>
      ) : null}

      {plan.appointments.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground">
          No appointments or tests yet. Add the next visit or scan you have planned.
        </p>
      ) : (
        <ul className="divide-y divide-border rounded-xl border border-border">
          {plan.appointments.map((appointment) => (
            <li key={appointment.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-medium text-foreground">{appointment.title}</p>
                  <Badge
                    size="sm"
                    tone={
                      appointment.status === "completed"
                        ? "green"
                        : appointment.status === "cancelled"
                          ? "red"
                          : "amber"
                    }
                  >
                    {APPOINTMENT_STATUS_LABELS[appointment.status]}
                  </Badge>
                </div>
                <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="size-3.5 text-primary" aria-hidden="true" />
                    {formatDateTime(appointment.scheduledAt)}
                  </span>
                  {appointment.providerName ? (
                    <span className="inline-flex items-center gap-1.5">
                      <Building2 className="size-3.5 text-primary" aria-hidden="true" />
                      {appointment.providerName}
                    </span>
                  ) : null}
                  {appointment.serviceName ? <span>{appointment.serviceName}</span> : null}
                </p>
                {appointment.notes ? (
                  <p className="text-pretty text-sm leading-relaxed text-ink-soft">{appointment.notes}</p>
                ) : null}
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                <Select
                  aria-label={`Status for ${appointment.title}`}
                  value={appointment.status}
                  disabled={busyId === appointment.id}
                  onChange={(event) => void changeStatus(appointment, event.target.value as AppointmentStatus)}
                  className="min-h-9 w-auto py-1 text-xs"
                >
                  {appointmentOrder.map((status) => (
                    <option key={status} value={status}>
                      {APPOINTMENT_STATUS_LABELS[status]}
                    </option>
                  ))}
                </Select>
                <DeleteControls
                  confirming={confirmId === appointment.id}
                  busy={busyId === appointment.id}
                  onAsk={() => setConfirmId(appointment.id)}
                  onCancel={() => setConfirmId(null)}
                  onConfirm={() => void removeAppointment(appointment.id)}
                  entityLabel={`appointment ${appointment.title}`}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </SectionShell>
  );
}

/* ------------------------------- Expenses ------------------------------- */

export function ExpensesSection({
  plan,
  onChanged,
}: {
  plan: CarePlanDetail;
  onChanged: () => Promise<void>;
}) {
  const [adding, setAdding] = useState(false);
  const [label, setLabel] = useState("");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState<ExpenseCategory>("consultation");
  const [status, setStatus] = useState<ExpenseStatus>("planned");
  const [appointmentId, setAppointmentId] = useState("");
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);

  const resetForm = () => {
    setLabel("");
    setAmount("");
    setCategory("consultation");
    setStatus("planned");
    setAppointmentId("");
    setErrors({});
    setFormError(null);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    const nextErrors: Record<string, string[]> = {};
    if (label.trim().length < 2) nextErrors.label = ["Enter a short expense label."];
    const numeric = Number(amount);
    if (amount.trim() === "" || !Number.isFinite(numeric) || numeric < 0) {
      nextErrors.amount = ["Enter an amount in whole rupees."];
    } else if (!Number.isInteger(numeric)) {
      nextErrors.amount = ["Use whole rupees, without paise."];
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSaving(true);
    try {
      await api.post<ExpenseDto>(`/care-plans/${plan.id}/expenses`, {
        label: label.trim(),
        amount: numeric,
        category,
        status,
        appointmentId: appointmentId || null,
      });
      await onChanged();
      resetForm();
      setAdding(false);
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

  const toggleStatus = async (expense: ExpenseDto) => {
    const nextStatus: ExpenseStatus = expense.status === "paid" ? "planned" : "paid";
    setBusyId(expense.id);
    setActionError(null);
    try {
      await api.patch<ExpenseDto>(`/expenses/${expense.id}`, { status: nextStatus });
      await onChanged();
    } catch (cause) {
      setActionError(errorMessage(cause));
    } finally {
      setBusyId(null);
    }
  };

  const removeExpense = async (expenseId: string) => {
    setBusyId(expenseId);
    setActionError(null);
    try {
      await api.delete(`/expenses/${expenseId}`);
      setConfirmId(null);
      await onChanged();
    } catch (cause) {
      setActionError(errorMessage(cause));
    } finally {
      setBusyId(null);
    }
  };

  const expenseCategories: ExpenseCategory[] = [...EXPENSE_CATEGORIES];

  return (
    <SectionShell
      icon={<ReceiptText className="size-5" aria-hidden="true" />}
      title="Planned expenses"
      count={plan.expenses.length}
      description="Money you expect to spend or have already paid. Mark items as paid as you go."
      addLabel="Add expense"
      adding={adding}
      onToggleAdd={() => {
        if (adding) {
          setAdding(false);
          resetForm();
        } else {
          setAdding(true);
        }
      }}
    >
      {actionError ? (
        <Callout tone="error" title="Could not update expenses">
          <p>{actionError}</p>
        </Callout>
      ) : null}

      <div className="grid grid-cols-3 gap-2 rounded-xl bg-muted/60 p-3 text-center">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Total</p>
          <p className="tabular mt-0.5 text-base font-semibold text-foreground">{formatInr(plan.totals.total)}</p>
        </div>
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Paid</p>
          <p className="tabular mt-0.5 text-base font-semibold text-success">{formatInr(plan.totals.paid)}</p>
        </div>
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Planned</p>
          <p className="tabular mt-0.5 text-base font-semibold text-warning">{formatInr(plan.totals.planned)}</p>
        </div>
      </div>

      {adding ? (
        <form onSubmit={handleSubmit} className="space-y-4 rounded-xl border border-border bg-muted/40 p-4" noValidate>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Expense" required error={errors.label?.[0]} className="sm:col-span-2">
              {(control) => (
                <Input
                  {...control}
                  value={label}
                  onChange={(event) => setLabel(event.target.value)}
                  placeholder="e.g. Cataract surgery package advance"
                  maxLength={120}
                />
              )}
            </Field>
            <Field label="Amount (₹)" required error={errors.amount?.[0]}>
              {(control) => (
                <Input
                  {...control}
                  type="number"
                  inputMode="numeric"
                  min={0}
                  step={1}
                  value={amount}
                  onChange={(event) => setAmount(event.target.value)}
                  placeholder="e.g. 25000"
                />
              )}
            </Field>
            <Field label="Category" required error={errors.category?.[0]}>
              {(control) => (
                <Select
                  {...control}
                  value={category}
                  onChange={(event) => setCategory(event.target.value as ExpenseCategory)}
                >
                  {expenseCategories.map((option) => (
                    <option key={option} value={option}>
                      {EXPENSE_CATEGORY_LABELS_WITH_OTHER[option]}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            <Field label="Status" required error={errors.status?.[0]}>
              {(control) => (
                <Select {...control} value={status} onChange={(event) => setStatus(event.target.value as ExpenseStatus)}>
                  {EXPENSE_STATUSES.map((option) => (
                    <option key={option} value={option}>
                      {EXPENSE_STATUS_LABELS[option]}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            <Field label="Link to appointment" optionalLabel error={errors.appointmentId?.[0]}>
              {(control) => (
                <Select
                  {...control}
                  value={appointmentId}
                  onChange={(event) => setAppointmentId(event.target.value)}
                  disabled={plan.appointments.length === 0}
                >
                  <option value="">
                    {plan.appointments.length === 0 ? "No appointments in this plan yet" : "Not linked"}
                  </option>
                  {plan.appointments.map((appointment) => (
                    <option key={appointment.id} value={appointment.id}>
                      {appointment.title} — {formatDateTime(appointment.scheduledAt)}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
          </div>
          {formError ? (
            <p role="alert" className="text-sm font-medium text-destructive">
              {formError}
            </p>
          ) : null}
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setAdding(false);
                resetForm();
              }}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button type="submit" size="sm" loading={saving}>
              {saving ? null : <Plus aria-hidden="true" />}
              Add expense
            </Button>
          </div>
        </form>
      ) : null}

      {plan.expenses.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground">
          No expenses planned yet. Add expected costs to see what is paid and what is still to come.
        </p>
      ) : (
        <ul className="divide-y divide-border rounded-xl border border-border">
          {plan.expenses.map((expense) => (
            <li key={expense.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0 space-y-1">
                <p className="font-medium text-foreground">{expense.label}</p>
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge size="sm" tone="outline">
                    {EXPENSE_CATEGORY_LABELS_WITH_OTHER[expense.category] ?? expense.category}
                  </Badge>
                  <Badge size="sm" tone={expense.status === "paid" ? "green" : "amber"}>
                    {EXPENSE_STATUS_LABELS[expense.status]}
                  </Badge>
                </div>
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-2">
                <p className="tabular mr-1 text-base font-semibold text-foreground">{formatInr(expense.amount)}</p>
                <Button
                  variant="outline"
                  size="sm"
                  loading={busyId === expense.id && confirmId !== expense.id}
                  disabled={busyId === expense.id}
                  onClick={() => void toggleStatus(expense)}
                >
                  {expense.status === "paid" ? "Mark planned" : "Mark paid"}
                </Button>
                <DeleteControls
                  confirming={confirmId === expense.id}
                  busy={busyId === expense.id}
                  onAsk={() => setConfirmId(expense.id)}
                  onCancel={() => setConfirmId(null)}
                  onConfirm={() => void removeExpense(expense.id)}
                  entityLabel={`expense ${expense.label}`}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </SectionShell>
  );
}

/* ------------------------------- Reminders ------------------------------- */

export function RemindersSection({
  plan,
  onChanged,
}: {
  plan: CarePlanDetail;
  onChanged: () => Promise<void>;
}) {
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState("");
  const [dueAt, setDueAt] = useState(defaultTomorrowAtTen);
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);

  const resetForm = () => {
    setTitle("");
    setDueAt(defaultTomorrowAtTen());
    setErrors({});
    setFormError(null);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    const nextErrors: Record<string, string[]> = {};
    if (title.trim().length < 2) nextErrors.title = ["Enter a reminder."];
    if (!dueAt || Number.isNaN(new Date(dueAt).getTime())) nextErrors.dueAt = ["Choose a due date and time."];
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSaving(true);
    try {
      await api.post<ReminderDto>(`/care-plans/${plan.id}/reminders`, {
        title: title.trim(),
        dueAt: new Date(dueAt).toISOString(),
      });
      await onChanged();
      resetForm();
      setAdding(false);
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

  const toggleCompleted = async (reminder: ReminderDto) => {
    setBusyId(reminder.id);
    setActionError(null);
    try {
      await api.patch<ReminderDto>(`/reminders/${reminder.id}`, { completed: !reminder.completed });
      await onChanged();
    } catch (cause) {
      setActionError(errorMessage(cause));
    } finally {
      setBusyId(null);
    }
  };

  const removeReminder = async (reminderId: string) => {
    setBusyId(reminderId);
    setActionError(null);
    try {
      await api.delete(`/reminders/${reminderId}`);
      setConfirmId(null);
      await onChanged();
    } catch (cause) {
      setActionError(errorMessage(cause));
    } finally {
      setBusyId(null);
    }
  };

  const now = Date.now();

  return (
    <SectionShell
      icon={<BellRing className="size-5" aria-hidden="true" />}
      title="Follow-up reminders"
      count={plan.reminders.length}
      description="Small nudges for medicines, dressing changes, report pick-ups and follow-up visits. Tick them off when done."
      addLabel="Add reminder"
      adding={adding}
      onToggleAdd={() => {
        if (adding) {
          setAdding(false);
          resetForm();
        } else {
          setAdding(true);
        }
      }}
    >
      {actionError ? (
        <Callout tone="error" title="Could not update reminders">
          <p>{actionError}</p>
        </Callout>
      ) : null}

      {adding ? (
        <form onSubmit={handleSubmit} className="space-y-4 rounded-xl border border-border bg-muted/40 p-4" noValidate>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Reminder" required error={errors.title?.[0]}>
              {(control) => (
                <Input
                  {...control}
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  placeholder="e.g. Post-op eye drop review"
                  maxLength={140}
                />
              )}
            </Field>
            <Field label="Due date and time" required error={errors.dueAt?.[0]}>
              {(control) => (
                <Input
                  {...control}
                  type="datetime-local"
                  value={dueAt}
                  onChange={(event) => setDueAt(event.target.value)}
                />
              )}
            </Field>
          </div>
          {formError ? (
            <p role="alert" className="text-sm font-medium text-destructive">
              {formError}
            </p>
          ) : null}
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setAdding(false);
                resetForm();
              }}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button type="submit" size="sm" loading={saving}>
              {saving ? null : <Plus aria-hidden="true" />}
              Add reminder
            </Button>
          </div>
        </form>
      ) : null}

      {plan.reminders.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground">
          No reminders yet. Add follow-up dates so they do not get lost.
        </p>
      ) : (
        <ul className="divide-y divide-border rounded-xl border border-border">
          {plan.reminders.map((reminder) => {
            const overdue = !reminder.completed && new Date(reminder.dueAt).getTime() < now;
            const busy = busyId === reminder.id;
            return (
              <li key={reminder.id} className="flex items-start justify-between gap-3 p-4">
                <div className="flex min-w-0 items-start gap-3">
                  <input
                    id={`reminder-${reminder.id}`}
                    type="checkbox"
                    checked={reminder.completed}
                    disabled={busy}
                    onChange={() => void toggleCompleted(reminder)}
                    className="mt-1 size-5 shrink-0 cursor-pointer rounded border-input accent-[var(--color-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-60"
                  />
                  <label htmlFor={`reminder-${reminder.id}`} className="min-w-0 cursor-pointer space-y-1">
                    <span
                      className={cn(
                        "block font-medium text-foreground",
                        reminder.completed && "text-muted-foreground line-through",
                      )}
                    >
                      {reminder.title}
                    </span>
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
                      <span className="inline-flex items-center gap-1.5">
                        <Clock className="size-3.5 text-primary" aria-hidden="true" />
                        Due {formatDateTime(reminder.dueAt)}
                      </span>
                      {reminder.completed ? (
                        <Badge size="sm" tone="green">
                          <Check aria-hidden="true" />
                          Done
                        </Badge>
                      ) : overdue ? (
                        <Badge size="sm" tone="red">
                          Overdue
                        </Badge>
                      ) : (
                        <Badge size="sm" tone="amber">
                          Pending
                        </Badge>
                      )}
                    </span>
                  </label>
                </div>
                <DeleteControls
                  confirming={confirmId === reminder.id}
                  busy={busy}
                  onAsk={() => setConfirmId(reminder.id)}
                  onCancel={() => setConfirmId(null)}
                  onConfirm={() => void removeReminder(reminder.id)}
                  entityLabel={`reminder ${reminder.title}`}
                />
              </li>
            );
          })}
        </ul>
      )}
    </SectionShell>
  );
}
