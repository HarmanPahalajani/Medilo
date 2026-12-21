"use client";

import { ClipboardList, HeartHandshake, ShieldCheck, UserPlus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button, ButtonLink } from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import { Checkbox, Field, Input } from "@/components/ui/field";
import { errorMessage, fieldErrorMap } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

const BENEFITS = [
  {
    icon: ClipboardList,
    title: "One private care plan",
    body: "Keep appointments, planned expenses and follow-up reminders together for a treatment or a family member.",
  },
  {
    icon: HeartHandshake,
    title: "A shortlist you can return to",
    body: "Save providers you are considering and compare indicative costs again later.",
  },
  {
    icon: ShieldCheck,
    title: "You stay in control",
    body: "Clear your care data or delete your account from the privacy page whenever you want.",
  },
];

export function RegisterClient({ next }: { next: string | null }) {
  const router = useRouter();
  const { user, loading, register, logout } = useAuth();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [consent, setConsent] = useState(false);
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const loginHref = next ? `/login?next=${encodeURIComponent(next)}` : "/login";

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    const nextErrors: Record<string, string[]> = {};
    if (fullName.trim().length < 2) nextErrors.fullName = ["Enter your name (at least 2 characters)."];
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      nextErrors.email = ["Enter a valid email address."];
    }
    if (password.length < 8) nextErrors.password = ["Use at least 8 characters."];
    if (confirmPassword !== password) nextErrors.confirmPassword = ["Passwords do not match."];
    if (!consent) nextErrors.consent = ["Consent is required to create an account."];
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    try {
      await register({ fullName: fullName.trim(), email: email.trim(), password, consent: true });
      router.replace(next ?? "/care-plan");
    } catch (cause) {
      const fieldErrors = fieldErrorMap(cause);
      setErrors(fieldErrors);
      if (Object.keys(fieldErrors).length === 0) setFormError(errorMessage(cause));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await logout();
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <div className="page-shell">
      <div className="mx-auto grid max-w-5xl gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
        <div className="surface-card mx-auto w-full max-w-md p-6 sm:p-8 lg:mx-0 lg:max-w-none">
          <div className="flex items-center gap-2.5">
            <span className="flex size-10 items-center justify-center rounded-xl border border-border/80 bg-white p-1 shadow-xs">
              <img src="/logo-mark.png" alt="Medilo" width={32} height={32} className="size-8 object-contain" />
            </span>
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">Private by default</p>
              <h1 className="text-2xl font-semibold sm:text-3xl">Create your account</h1>
            </div>
          </div>
          <p className="mt-3 text-pretty text-sm leading-relaxed text-ink-soft">
            An account lets you save providers and keep a private care plan. Searching providers, estimating
            costs and using the guided care finder do not need an account.
          </p>

          {loading ? (
            <div className="mt-6 space-y-3" aria-hidden="true">
              <div className="h-11 animate-pulse rounded-xl bg-muted" />
              <div className="h-11 animate-pulse rounded-xl bg-muted" />
              <div className="h-11 animate-pulse rounded-xl bg-muted" />
            </div>
          ) : user ? (
            <div className="mt-6 space-y-4">
              <Callout tone="success" title={`You are already signed in as ${user.fullName}`} role="status">
                <p className="break-all">{user.email}</p>
                <p>Sign out first if you want to create a different account on this device.</p>
              </Callout>
              <div className="flex flex-wrap gap-2">
                <ButtonLink href={user.role === "admin" ? "/admin" : "/care-plan"}>
                  {user.role === "admin" ? "Go to admin" : "Go to my care plan"}
                </ButtonLink>
                <Button variant="outline" onClick={handleSignOut} loading={signingOut}>
                  Sign out
                </Button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
              {formError ? (
                <Callout tone="error" title="Could not create your account">
                  <p>{formError}</p>
                </Callout>
              ) : null}

              <Field label="Full name" required error={errors.fullName?.[0]}>
                {(control) => (
                  <Input
                    {...control}
                    autoComplete="name"
                    value={fullName}
                    onChange={(event) => setFullName(event.target.value)}
                    placeholder="e.g. Ananya Sharma"
                    maxLength={80}
                  />
                )}
              </Field>

              <Field label="Email" required error={errors.email?.[0]}>
                {(control) => (
                  <Input
                    {...control}
                    type="email"
                    autoComplete="email"
                    inputMode="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="you@example.com"
                    maxLength={254}
                  />
                )}
              </Field>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  label="Password"
                  required
                  error={errors.password?.[0]}
                  hint="At least 8 characters. Use a password you do not reuse elsewhere."
                >
                  {(control) => (
                    <Input
                      {...control}
                      type="password"
                      autoComplete="new-password"
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      maxLength={72}
                    />
                  )}
                </Field>
                <Field label="Confirm password" required error={errors.confirmPassword?.[0]}>
                  {(control) => (
                    <Input
                      {...control}
                      type="password"
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(event) => setConfirmPassword(event.target.value)}
                      maxLength={72}
                    />
                  )}
                </Field>
              </div>

              <div className="space-y-1.5">
                <Checkbox
                  checked={consent}
                  onChange={(event) => setConsent(event.target.checked)}
                  aria-invalid={errors.consent ? true : undefined}
                  aria-describedby={errors.consent ? "consent-error" : "consent-hint"}
                  label={
                    <span>
                      I consent to Medilo storing my account details and the care-plan information I
                      choose to enter, so I can use the private care-plan features. I have read the{" "}
                      <Link
                        href="/privacy"
                        className="rounded-sm font-semibold text-primary underline underline-offset-2 hover:text-primary-hover"
                      >
                        privacy notice
                      </Link>
                      .
                    </span>
                  }
                />
                <p id="consent-hint" className="pl-8 text-xs leading-relaxed text-muted-foreground">
                  This demo stores data locally for the prototype. Enter only synthetic information — do not
                  add real medical records.
                </p>
                {errors.consent ? (
                  <p id="consent-error" role="alert" className="pl-8 text-xs font-medium text-destructive">
                    {errors.consent[0]}
                  </p>
                ) : null}
              </div>

              <Button type="submit" size="lg" className="w-full" loading={submitting}>
                {submitting ? null : <UserPlus aria-hidden="true" />}
                {submitting ? "Creating your account…" : "Create account"}
              </Button>

              <p className="text-center text-sm text-ink-soft">
                Already have an account?{" "}
                <Link
                  href={loginHref}
                  className="rounded-sm font-semibold text-primary underline underline-offset-4 hover:text-primary-hover"
                >
                  Sign in
                </Link>
              </p>
            </form>
          )}
        </div>

        <aside className="space-y-4" aria-label="What an account gives you">
          <div className="surface-card space-y-4 p-5 sm:p-6">
            <h2 className="font-sans text-base font-semibold">What you get</h2>
            <ul className="space-y-4">
              {BENEFITS.map((benefit) => (
                <li key={benefit.title} className="flex gap-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-sage text-primary">
                    <benefit.icon className="size-4" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-foreground">{benefit.title}</p>
                    <p className="mt-0.5 text-sm leading-relaxed text-ink-soft">{benefit.body}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <Callout tone="warning" title="Synthetic data only" role="note">
            <p>
              Medilo is a demonstration build. Please use invented information only — never enter real
              diagnoses, reports, prescriptions or identity numbers.
            </p>
          </Callout>
        </aside>
      </div>
    </div>
  );
}
