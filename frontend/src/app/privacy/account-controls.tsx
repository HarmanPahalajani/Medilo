"use client";

import {
  CheckCircle2,
  Eraser,
  LogIn,
  ShieldCheck,
  Trash2,
  UserRound,
} from "lucide-react";
import { useState, type FormEvent } from "react";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import { Field, Input } from "@/components/ui/field";
import { LoadingState } from "@/components/ui/primitives";
import { api, errorMessage, fieldErrorMap } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { formatDate } from "@/lib/format";

/**
 * Privacy controls for the signed-in user:
 *  - Clear care data: deletes every care plan (appointments, expenses, reminders)
 *    and saved provider, while keeping the account itself.
 *  - Delete account: permanent, requires the current password and typing DELETE.
 *    Seeded demo accounts cannot be deleted; the API returns 403 for those.
 */
export function AccountControls() {
  const { user, loading, setUser } = useAuth();
  const [notice, setNotice] = useState<string | null>(null);

  if (loading) {
    return <LoadingState label="Checking your session…" />;
  }

  if (!user) {
    return (
      <div className="surface-card space-y-4 p-5 sm:p-6">
        <div className="flex items-center gap-2.5">
          <span className="flex size-10 items-center justify-center rounded-xl bg-sage text-primary">
            <UserRound className="size-5" aria-hidden="true" />
          </span>
          <h3 className="font-sans text-lg font-semibold">You are not signed in</h3>
        </div>
        {notice ? (
          <Callout tone="success" title={notice} role="status" icon={<CheckCircle2 aria-hidden="true" />} />
        ) : null}
        <p className="text-sm leading-relaxed text-ink-soft">
          Clearing care data and deleting an account are only available when you are signed in. You do not
          need an account to search providers, estimate costs or use the guided care finder.
        </p>
        <div className="flex flex-wrap gap-2">
          <ButtonLink href="/login?next=%2Fprivacy">
            <LogIn aria-hidden="true" />
            Sign in
          </ButtonLink>
          <ButtonLink href="/register" variant="outline">
            Create account
          </ButtonLink>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="surface-card space-y-4 p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex size-10 items-center justify-center rounded-xl bg-sage text-primary">
              <ShieldCheck className="size-5" aria-hidden="true" />
            </span>
            <div>
              <h3 className="font-sans text-lg font-semibold">Signed in as {user.fullName}</h3>
              <p className="break-all text-sm text-muted-foreground">{user.email}</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <Badge tone={user.role === "admin" ? "teal" : "neutral"}>{user.role === "admin" ? "Administrator" : "Patient"}</Badge>
            {user.isDemo ? <Badge tone="amber">Seeded demo account</Badge> : null}
          </div>
        </div>
        <dl className="grid gap-3 text-sm sm:grid-cols-2">
          <div className="rounded-xl bg-muted/60 px-4 py-3">
            <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Account created</dt>
            <dd className="mt-0.5 text-foreground">{formatDate(user.createdAt)}</dd>
          </div>
          <div className="rounded-xl bg-muted/60 px-4 py-3">
            <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Consent recorded</dt>
            <dd className="mt-0.5 text-foreground">{formatDate(user.consentAt)}</dd>
          </div>
        </dl>
      </div>

      <ClearCareDataCard onDone={(message) => setNotice(message)} />
      <DeleteAccountCard
        isDemo={user.isDemo}
        onDeleted={() => {
          setNotice("Your account and all of its care data have been deleted.");
          setUser(null);
        }}
      />
    </div>
  );
}

function ClearCareDataCard({ onDone }: { onDone: (message: string) => void }) {
  const [confirming, setConfirming] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<string | null>(null);

  const clear = async () => {
    setClearing(true);
    setError(null);
    try {
      await api.delete<{ cleared: boolean }>("/auth/me/data");
      setConfirming(false);
      const message = "Your care data was cleared. Your account is still active.";
      setResult(message);
      onDone(message);
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setClearing(false);
    }
  };

  return (
    <section className="surface-card space-y-4 p-5 sm:p-6" aria-labelledby="clear-care-data-heading">
      <div className="flex items-start gap-2.5">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent text-accent-foreground">
          <Eraser className="size-5" aria-hidden="true" />
        </span>
        <div className="space-y-1">
          <h3 id="clear-care-data-heading" className="font-sans text-lg font-semibold">
            Clear care data
          </h3>
          <p className="text-sm leading-relaxed text-ink-soft">
            Deletes all of your care plans — including their appointments and tests, planned expenses and
            reminders — and every provider you have saved. Your sign-in account stays active so you can start
            fresh. This works for demo accounts too.
          </p>
        </div>
      </div>

      {result ? (
        <Callout tone="success" title={result} role="status" icon={<CheckCircle2 aria-hidden="true" />} />
      ) : null}
      {error ? (
        <Callout tone="error" title="Could not clear your care data">
          <p>{error}</p>
        </Callout>
      ) : null}

      {!confirming ? (
        <Button
          variant="outline"
          onClick={() => {
            setConfirming(true);
            setResult(null);
            setError(null);
          }}
        >
          <Eraser aria-hidden="true" />
          Clear care data
        </Button>
      ) : (
        <div
          role="group"
          aria-label="Confirm clearing care data"
          className="space-y-3 rounded-xl border border-accent-foreground/25 bg-accent/60 p-4"
        >
          <p className="text-sm font-medium text-foreground">
            Clear every care plan, appointment, expense, reminder and saved provider in your account?
          </p>
          <p className="text-xs leading-relaxed text-ink-soft">
            Your account and sign-in stay as they are. This cannot be undone.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button variant="danger" size="sm" loading={clearing} onClick={() => void clear()}>
              Yes, clear care data
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setConfirming(false)}
              disabled={clearing}
            >
              Keep my data
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}

function DeleteAccountCard({ isDemo, onDeleted }: { isDemo: boolean; onDeleted: () => void }) {
  const [password, setPassword] = useState("");
  const [confirmText, setConfirmText] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    const nextErrors: Record<string, string[]> = {};
    if (password.length === 0) nextErrors.password = ["Enter your current password to confirm."];
    if (confirmText !== "DELETE") nextErrors.confirm = ["Type DELETE in capital letters to confirm."];
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setDeleting(true);
    try {
      await api.delete<{ deleted: boolean }>("/auth/me", { password, confirm: "DELETE" });
      onDeleted();
    } catch (cause) {
      const fieldErrors = fieldErrorMap(cause);
      setErrors(fieldErrors);
      if (Object.keys(fieldErrors).length === 0 || fieldErrors.formErrors) {
        setFormError(errorMessage(cause));
      }
      setDeleting(false);
    }
  };

  return (
    <section
      className="surface-card space-y-4 border-destructive/20 p-5 sm:p-6"
      aria-labelledby="delete-account-heading"
    >
      <div className="flex items-start gap-2.5">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-destructive/10 text-destructive">
          <Trash2 className="size-5" aria-hidden="true" />
        </span>
        <div className="space-y-1">
          <h3 id="delete-account-heading" className="font-sans text-lg font-semibold">
            Delete account
          </h3>
          <p className="text-sm leading-relaxed text-ink-soft">
            Permanently deletes your account, your care plans and saved providers, and signs you out on this
            device. This cannot be undone.
          </p>
        </div>
      </div>

      {isDemo ? (
        <Callout tone="info" title="Seeded demo accounts cannot be deleted" role="note">
          <p>
            This account exists so anyone can try Swasthya Setu, so it is kept after sign-out. Use{" "}
            <strong className="font-semibold text-foreground">Clear care data</strong> above to erase its saved
            items, or register your own account to test full deletion.
          </p>
        </Callout>
      ) : !showForm ? (
        <Button variant="danger-outline" onClick={() => setShowForm(true)}>
          <Trash2 aria-hidden="true" />
          Delete my account…
        </Button>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-xl border border-destructive/20 bg-destructive/[0.03] p-4"
          aria-label="Confirm account deletion"
          noValidate
        >
          {formError ? (
            <Callout tone="error" title="Could not delete your account">
              <p>{formError}</p>
            </Callout>
          ) : null}
          <p className="text-sm leading-relaxed text-ink-soft">
            Enter your password and type <strong className="font-semibold text-foreground">DELETE</strong> to
            confirm. Your care plans and saved providers will be removed with your account.
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Current password" required error={errors.password?.[0]}>
              {(control) => (
                <Input
                  {...control}
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  maxLength={72}
                />
              )}
            </Field>
            <Field
              label="Type DELETE to confirm"
              required
              error={errors.confirm?.[0]}
              hint="Capital letters, exactly DELETE."
            >
              {(control) => (
                <Input
                  {...control}
                  autoComplete="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  value={confirmText}
                  onChange={(event) => setConfirmText(event.target.value)}
                  placeholder="DELETE"
                  maxLength={6}
                />
              )}
            </Field>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" variant="danger" loading={deleting}>
              {deleting ? null : <Trash2 aria-hidden="true" />}
              Delete my account permanently
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                setShowForm(false);
                setPassword("");
                setConfirmText("");
                setErrors({});
                setFormError(null);
              }}
              disabled={deleting}
            >
              Cancel
            </Button>
          </div>
        </form>
      )}
    </section>
  );
}
