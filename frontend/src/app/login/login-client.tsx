"use client";

import { DEMO_PATIENT_ACCOUNT } from "@medilo/shared";
import { LogIn, Sparkles } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button, ButtonLink } from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import { Field, Input } from "@/components/ui/field";
import { errorMessage, fieldErrorMap } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { signInWithGooglePopup } from "@/lib/firebase";
import { useLanguage } from "@/lib/language-context";

export function LoginClient({ next }: { next: string | null }) {
  const router = useRouter();
  const { user, loading, login, loginWithFirebase, logout } = useAuth();
  const { t } = useLanguage();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const registerHref = next ? `/register?next=${encodeURIComponent(next)}` : "/register";

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    const nextErrors: Record<string, string[]> = {};
    if (!email.trim()) nextErrors.email = ["Enter your email address."];
    if (!password) nextErrors.password = ["Enter your password."];
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    try {
      const signedIn = await login({ email: email.trim(), password });
      const target = next ?? (signedIn.role === "admin" ? "/admin" : "/care-plan");
      router.replace(target);
    } catch (cause) {
      const fieldErrors = fieldErrorMap(cause);
      setErrors(fieldErrors);
      if (Object.keys(fieldErrors).length === 0) setFormError(errorMessage(cause));
    } finally {
      setSubmitting(false);
    }
  };

  const handleFillDemoPatient = () => {
    setFormError(null);
    setErrors({});
    setEmail(DEMO_PATIENT_ACCOUNT.email);
    setPassword(DEMO_PATIENT_ACCOUNT.password);
  };

  const handleGoogleSignIn = async () => {
    setFormError(null);
    setGoogleSubmitting(true);
    try {
      const { idToken } = await signInWithGooglePopup();
      const signedIn = await loginWithFirebase(idToken);
      const target = next ?? (signedIn.role === "admin" ? "/admin" : "/care-plan");
      router.replace(target);
    } catch (cause) {
      setFormError(errorMessage(cause));
    } finally {
      setGoogleSubmitting(false);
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
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">Private area</p>
              <h1 className="text-2xl font-semibold sm:text-3xl">{t("auth.signIn")}</h1>
            </div>
          </div>
          <p className="mt-3 text-pretty text-sm leading-relaxed text-ink-soft">
            Sign in to open your care plan, saved providers, appointments, planned expenses and reminders.
          </p>

          {loading ? (
            <div className="mt-6 space-y-3" aria-hidden="true">
              <div className="h-11 animate-pulse rounded-xl bg-muted" />
              <div className="h-11 animate-pulse rounded-xl bg-muted" />
            </div>
          ) : user ? (
            <div className="mt-6 space-y-4">
              <Callout tone="success" title={`You are signed in as ${user.fullName}`} role="status">
                <p className="break-all">{user.email}</p>
                <p>
                  {user.role === "admin"
                    ? "Your account has administrator access to source-backed directory management."
                    : "Your account can view and manage its own private care plan."}
                </p>
              </Callout>
              <div className="flex flex-wrap gap-2">
                <ButtonLink href={next ?? (user.role === "admin" ? "/admin" : "/care-plan")}>
                  {user.role === "admin" ? "Go to admin" : "Go to my care plan"}
                </ButtonLink>
                <Button variant="outline" onClick={handleSignOut} loading={signingOut}>
                  Sign in with another account
                </Button>
              </div>
            </div>
          ) : (
            <div className="mt-6 space-y-5">
              {formError ? (
                <Callout tone="error" title="Could not sign in">
                  <p>{formError}</p>
                </Callout>
              ) : null}

              <div className="space-y-2.5">
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  className="w-full"
                  onClick={() => void handleGoogleSignIn()}
                  loading={googleSubmitting}
                >
                  {googleSubmitting ? t("auth.signingIn") : t("auth.googleSignIn")}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="w-full border border-dashed border-primary/30 text-primary hover:bg-sage/60"
                  onClick={handleFillDemoPatient}
                >
                  <Sparkles className="size-4" aria-hidden="true" />
                  {t("auth.demoPatientButton")}
                </Button>
              </div>

              <div className="relative flex items-center py-1 text-xs uppercase tracking-wider text-muted-foreground">
                <span className="flex-1 border-t border-border" />
                <span className="px-3">or email &amp; password</span>
                <span className="flex-1 border-t border-border" />
              </div>

              <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                <Field label={t("auth.emailLabel")} required error={errors.email?.[0]}>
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

                <Field label={t("auth.passwordLabel")} required error={errors.password?.[0]}>
                  {(control) => (
                    <Input
                      {...control}
                      type="password"
                      autoComplete="current-password"
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      placeholder="Your password"
                      maxLength={72}
                    />
                  )}
                </Field>

                <Button type="submit" size="lg" className="w-full" loading={submitting}>
                  {submitting ? null : <LogIn aria-hidden="true" />}
                  {submitting ? t("auth.signingIn") : t("auth.signIn")}
                </Button>

                <p className="text-center text-sm text-ink-soft">
                  New to Medilo?{" "}
                  <Link
                    href={registerHref}
                    className="rounded-sm font-semibold text-primary underline underline-offset-4 hover:text-primary-hover"
                  >
                    {t("auth.createAccount")}
                  </Link>
                </p>
              </form>
            </div>
          )}
        </div>

        <aside className="space-y-4" aria-label="Account and privacy">
          <Callout tone="info" title="How your session works" role="note">
            <p>
              Signing in sets a secure, HTTP-only cookie that this site&apos;s scripts cannot read. Sign out on
              a shared device when you finish.
            </p>
            <Link
              href="/privacy"
              className="rounded-sm text-sm font-semibold text-primary underline underline-offset-4 hover:text-primary-hover"
            >
              Privacy, consent &amp; data
            </Link>
          </Callout>
          <Callout tone="warning" title="Demo patient quick-fill" role="note">
            <p>
              Use <strong>{t("auth.demoPatientButton")}</strong> to try the synthetic cataract care journey
              without creating a new account. Never enter real medical records.
            </p>
          </Callout>
        </aside>
      </div>
    </div>
  );
}
