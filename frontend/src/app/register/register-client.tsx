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
import { useLanguage } from "@/lib/language-context";

export function RegisterClient({ next }: { next: string | null }) {
  const router = useRouter();
  const { user, loading, register, logout } = useAuth();
  const { L } = useLanguage();

  const BENEFITS = [
    {
      icon: ClipboardList,
      title: L("One private care plan", "एक निजी केयर प्लान"),
      body: L(
        "Keep appointments, planned expenses and follow-up reminders together for a treatment or a family member.",
        "किसी इलाज या परिवार के सदस्य के लिए अपॉइंटमेंट, योजित खर्च और फ़ॉलो-अप रिमाइंडर एक जगह रखें।",
      ),
    },
    {
      icon: HeartHandshake,
      title: L("A shortlist you can return to", "सहेजी गई सूची जिस पर कभी भी लौटें"),
      body: L(
        "Save providers you are considering and compare indicative costs again later.",
        "जिन अस्पतालों पर आप विचार कर रहे हैं उन्हें सेव करें और बाद में अनुमानित खर्चों की दोबारा तुलना करें।",
      ),
    },
    {
      icon: ShieldCheck,
      title: L("You stay in control", "नियंत्रण आपके हाथ में"),
      body: L(
        "Clear your care data or delete your account from the privacy page whenever you want.",
        "जब चाहें गोपनीयता पृष्ठ से अपना केयर डेटा हटाएं या अपना खाता डिलीट करें।",
      ),
    },
  ];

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
    if (fullName.trim().length < 2) {
      nextErrors.fullName = [L("Enter your name (at least 2 characters).", "अपना नाम दर्ज करें (कम से कम 2 अक्षर)।")];
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      nextErrors.email = [L("Enter a valid email address.", "एक मान्य ईमेल पता दर्ज करें।")];
    }
    if (password.length < 8) {
      nextErrors.password = [L("Use at least 8 characters.", "कम से कम 8 अक्षर उपयोग करें।")];
    }
    if (confirmPassword !== password) {
      nextErrors.confirmPassword = [L("Passwords do not match.", "पासवर्ड मेल नहीं खा रहे हैं।")];
    }
    if (!consent) {
      nextErrors.consent = [L("Consent is required to create an account.", "खाता बनाने के लिए सहमति आवश्यक है।")];
    }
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
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">
                {L("Private by default", "डिफ़ॉल्ट रूप से निजी")}
              </p>
              <h1 className="text-2xl font-semibold sm:text-3xl">
                {L("Create your account", "अपना खाता बनाएं")}
              </h1>
            </div>
          </div>
          <p className="mt-3 text-pretty text-sm leading-relaxed text-ink-soft">
            {L(
              "An account lets you save providers and keep a private care plan. Searching providers, estimating costs and using the guided care finder do not need an account.",
              "खाता बनाने से आप अस्पताल सेव कर सकते हैं और अपनी निजी केयर प्लान रख सकते हैं। अस्पताल खोजने, खर्च अनुमान लगाने और गाइडेड केयर फ़ाइंडर का उपयोग करने के लिए खाता आवश्यक नहीं है।",
            )}
          </p>

          {loading ? (
            <div className="mt-6 space-y-3" aria-hidden="true">
              <div className="h-11 animate-pulse rounded-xl bg-muted" />
              <div className="h-11 animate-pulse rounded-xl bg-muted" />
              <div className="h-11 animate-pulse rounded-xl bg-muted" />
            </div>
          ) : user ? (
            <div className="mt-6 space-y-4">
              <Callout
                tone="success"
                title={L(`You are already signed in as ${user.fullName}`, `आप पहले से ${user.fullName} के रूप में लॉग इन हैं`)}
                role="status"
              >
                <p className="break-all">{user.email}</p>
                <p>
                  {L(
                    "Sign out first if you want to create a different account on this device.",
                    "इस डिवाइस पर दूसरा खाता बनाने के लिए पहले लॉग आउट करें।",
                  )}
                </p>
              </Callout>
              <div className="flex flex-wrap gap-2">
                <ButtonLink href={user.role === "admin" ? "/admin" : "/care-plan"}>
                  {user.role === "admin"
                    ? L("Go to admin", "एडमिन पैनल पर जाएं")
                    : L("Go to my care plan", "मेरी केयर प्लान देखें")}
                </ButtonLink>
                <Button variant="outline" onClick={handleSignOut} loading={signingOut}>
                  {L("Sign out", "लॉग आउट करें")}
                </Button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
              {formError ? (
                <Callout tone="error" title={L("Could not create your account", "खाता नहीं बन सका")}>
                  <p>{formError}</p>
                </Callout>
              ) : null}

              <Field label={L("Full name", "पूरा नाम")} required error={errors.fullName?.[0]}>
                {(control) => (
                  <Input
                    {...control}
                    autoComplete="name"
                    value={fullName}
                    onChange={(event) => setFullName(event.target.value)}
                    placeholder={L("e.g. Ananya Sharma", "उदा. अनन्या शर्मा")}
                    maxLength={80}
                  />
                )}
              </Field>

              <Field label={L("Email", "ईमेल")} required error={errors.email?.[0]}>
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
                  label={L("Password", "पासवर्ड")}
                  required
                  error={errors.password?.[0]}
                  hint={L(
                    "At least 8 characters. Use a password you do not reuse elsewhere.",
                    "कम से कम 8 अक्षर। ऐसा पासवर्ड चुनें जिसे आप कहीं और उपयोग न करते हों।",
                  )}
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
                <Field label={L("Confirm password", "पासवर्ड की पुष्टि करें")} required error={errors.confirmPassword?.[0]}>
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
                      {L(
                        "I consent to Medilo storing my account details and the care-plan information I choose to enter, so I can use the private care-plan features. I have read the ",
                        "मैं सहमति देता/देती हूँ कि निजी केयर प्लान सुविधाओं के लिए Medilo मेरे खाते का विवरण और मेरे द्वारा दर्ज की गई जानकारी सेव करे। मैंने ",
                      )}
                      <Link
                        href="/privacy"
                        className="rounded-sm font-semibold text-primary underline underline-offset-2 hover:text-primary-hover"
                      >
                        {L("privacy notice", "गोपनीयता सूचना")}
                      </Link>
                      {L(".", " पढ़ ली है।")}
                    </span>
                  }
                />
                <p id="consent-hint" className="pl-8 text-xs leading-relaxed text-muted-foreground">
                  {L(
                    "This demo stores data locally for the prototype. Enter only synthetic information — do not add real medical records.",
                    "यह डेमो केवल परीक्षण के लिए डेटा सहेजता है। कृपया केवल नमूना जानकारी दर्ज करें — वास्तविक मेडिकल रिकॉर्ड न डालें।",
                  )}
                </p>
                {errors.consent ? (
                  <p id="consent-error" role="alert" className="pl-8 text-xs font-medium text-destructive">
                    {errors.consent[0]}
                  </p>
                ) : null}
              </div>

              <Button type="submit" size="lg" className="w-full" loading={submitting}>
                {submitting ? null : <UserPlus aria-hidden="true" />}
                {submitting
                  ? L("Creating your account…", "खाता बनाया जा रहा है…")
                  : L("Create account", "खाता बनाएं")}
              </Button>

              <p className="text-center text-sm text-ink-soft">
                {L("Already have an account?", "क्या आपका पहले से खाता है?")}{" "}
                <Link
                  href={loginHref}
                  className="rounded-sm font-semibold text-primary underline underline-offset-4 hover:text-primary-hover"
                >
                  {L("Sign in", "लॉग इन करें")}
                </Link>
              </p>
            </form>
          )}
        </div>

        <aside className="space-y-4" aria-label={L("What an account gives you", "खाते के फायदे")}>
          <div className="surface-card space-y-4 p-5 sm:p-6">
            <h2 className="font-sans text-base font-semibold">{L("What you get", "आपको क्या मिलता है")}</h2>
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

          <Callout tone="warning" title={L("Synthetic data only", "केवल नमूना डेटा")} role="note">
            <p>
              {L(
                "Medilo is a demonstration build. Please use invented information only — never enter real diagnoses, reports, prescriptions or identity numbers.",
                "Medilo एक प्रदर्शन संस्करण है। कृपया केवल काल्पनिक जानकारी दर्ज करें — वास्तविक निदान, रिपोर्ट, पर्चे या पहचान संख्या कभी दर्ज न करें।",
              )}
            </p>
          </Callout>
        </aside>
      </div>
    </div>
  );
}
