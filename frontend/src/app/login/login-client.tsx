"use client";

import { DEMO_PATIENT_ACCOUNT } from "@medilo/shared";
import { LogIn } from "lucide-react";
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
  const { t, L } = useLanguage();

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
    if (!email.trim()) nextErrors.email = [L("Enter your email address.", "अपना ईमेल पता दर्ज करें।")];
    if (!password) nextErrors.password = [L("Enter your password.", "अपना पासवर्ड दर्ज करें।")];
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
            <img src="/medilo-mark.svg" alt="Medilo" width={36} height={36} className="size-9 rounded-xl" />
            <div>
              <p className="text-sm font-semibold text-primary">{L("Private care space", "निजी स्वास्थ्य स्थान")}</p>
              <h1 className="text-2xl font-bold sm:text-3xl">{t("auth.signIn")}</h1>
            </div>
          </div>
          <p className="mt-3 text-pretty text-base leading-relaxed text-ink-soft">
            {L(
              "Sign in to save hospitals, keep your care plan, and check bills later. Your session uses a secure HttpOnly cookie on web (and encrypted SecureStore on Android).",
              "अस्पताल सेव करने, अपनी केयर प्लान रखने और बाद में बिल जांचने के लिए लॉग इन करें। वेब पर आपका सत्र सुरक्षित HttpOnly कुकी (और एंड्रॉइड पर एन्क्रिप्टेड SecureStore) का उपयोग करता है।",
            )}
          </p>

          {loading ? (
            <div className="mt-6 space-y-3" aria-hidden="true">
              <div className="h-11 animate-pulse rounded-xl bg-muted" />
              <div className="h-11 animate-pulse rounded-xl bg-muted" />
            </div>
          ) : user ? (
            <div className="mt-6 space-y-4">
              <Callout
                tone="success"
                title={L(`You are signed in as ${user.fullName}`, `आप ${user.fullName} के रूप में लॉग इन हैं`)}
                role="status"
              >
                <p className="break-all">{user.email}</p>
                <p>
                  {user.role === "admin"
                    ? L(
                        "Your account has administrator access to source-backed directory management.",
                        "आपके खाते को निर्देशिका प्रबंधन के लिए व्यवस्थापक अधिकार प्राप्त हैं।",
                      )
                    : L(
                        "Your account can view and manage its own private care plan.",
                        "आपका खाता अपनी निजी केयर प्लान देख और संभाल सकता है।",
                      )}
                </p>
              </Callout>
              <div className="flex flex-wrap gap-2">
                <ButtonLink href={next ?? (user.role === "admin" ? "/admin" : "/care-plan")}>
                  {user.role === "admin"
                    ? L("Go to admin", "एडमिन पैनल पर जाएं")
                    : L("Go to my care plan", "मेरी केयर प्लान देखें")}
                </ButtonLink>
                <Button variant="outline" onClick={handleSignOut} loading={signingOut}>
                  {L("Sign in with another account", "दूसरे खाते से लॉग इन करें")}
                </Button>
              </div>
            </div>
          ) : (
            <div className="mt-6 space-y-5">
              {formError ? (
                <Callout tone="error" title={L("Could not sign in", "लॉग इन नहीं हो सका")}>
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
                  <LogIn className="size-4" aria-hidden="true" />
                  {t("auth.demoPatientButton")}
                </Button>
              </div>

              <div className="relative flex items-center py-1 text-xs uppercase tracking-wider text-muted-foreground">
                <span className="flex-1 border-t border-border" />
                <span className="px-3">{L("or email & password", "या ईमेल और पासवर्ड")}</span>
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
                      placeholder={L("Your password", "आपका पासवर्ड")}
                      maxLength={72}
                    />
                  )}
                </Field>

                <Button type="submit" size="lg" className="w-full" loading={submitting}>
                  {submitting ? null : <LogIn aria-hidden="true" />}
                  {submitting ? t("auth.signingIn") : t("auth.signIn")}
                </Button>

                <p className="text-center text-sm text-ink-soft">
                  {L("New to Medilo?", "Medilo पर नए हैं?")}{" "}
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

        <aside className="space-y-4" aria-label={L("Account and privacy", "खाता और गोपनीयता")}>
          <Callout tone="info" title={L("How your session works", "आपका सत्र कैसे काम करता है")} role="note">
            <p>
              {L(
                "Signing in sets a secure, HTTP-only cookie that this site's scripts cannot read. Sign out on a shared device when you finish.",
                "लॉग इन करने से एक सुरक्षित HTTP-only कुकी सेट होती है जिसे वेबसाइट की स्क्रिप्ट पढ़ नहीं सकती। साझा डिवाइस पर काम पूरा होने के बाद लॉग आउट करें।",
              )}
            </p>
            <Link
              href="/privacy"
              className="rounded-sm text-sm font-semibold text-primary underline underline-offset-4 hover:text-primary-hover"
            >
              {L("Privacy, consent & data", "गोपनीयता, सहमति और डेटा")}
            </Link>
          </Callout>
          <Callout tone="warning" title={L("Demo patient quick-fill", "डेमो मरीज़ त्वरित लॉग इन")} role="note">
            <p>
              {L(
                `Use "${t("auth.demoPatientButton")}" to try the synthetic cataract care journey without creating a new account. Never enter real medical records.`,
                `नया खाता बनाए बिना डेमो मोतियाबिंद केयर जर्नी देखने के लिए "${t("auth.demoPatientButton")}" का उपयोग करें। कभी भी वास्तविक मेडिकल रिकॉर्ड दर्ज न करें।`,
              )}
            </p>
          </Callout>
        </aside>
      </div>
    </div>
  );
}
