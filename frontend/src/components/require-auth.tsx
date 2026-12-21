"use client";

import { LockKeyhole, ShieldAlert } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState, LoadingState } from "@/components/ui/primitives";
import { useAuth } from "@/lib/auth-context";
import { useLanguage } from "@/lib/language-context";

/**
 * Client-side gate for private pages. The API enforces auth and roles on every
 * request; this gate only chooses what to render and sends signed-out visitors
 * to the sign-in page with a safe return path.
 */
export function AuthGate({
  children,
  next,
  adminOnly = false,
}: {
  children: ReactNode;
  next: string;
  adminOnly?: boolean;
}) {
  const { user, loading } = useAuth();
  const { lang } = useLanguage();
  const hi = lang === "hi";
  const router = useRouter();
  const loginHref = `/login?next=${encodeURIComponent(next)}`;

  useEffect(() => {
    if (!loading && !user) {
      router.replace(loginHref);
    }
  }, [loading, user, router, loginHref]);

  if (loading) {
    return <LoadingState label={hi ? "आपका सत्र जांच रहे हैं…" : "Checking your session…"} />;
  }

  if (!user) {
    return (
      <EmptyState
        icon={LockKeyhole}
        title={hi ? "आगे बढ़ने के लिए साइन इन करें" : "Sign in to continue"}
        description={
          hi
            ? "यह अनुभाग आपके Medilo खाते के लिए निजी है। देखने के लिए साइन इन करें या मुफ़्त खाता बनाएं।"
            : "This area is private to your Medilo account. Sign in or create a free account to view it."
        }
        action={
          <>
            <ButtonLink href={loginHref}>{hi ? "साइन इन करें" : "Sign in"}</ButtonLink>
            <ButtonLink href="/register" variant="outline">
              {hi ? "खाता बनाएं" : "Create account"}
            </ButtonLink>
          </>
        }
      />
    );
  }

  if (adminOnly && user.role !== "admin") {
    return (
      <EmptyState
        icon={ShieldAlert}
        title={hi ? "एडमिन अनुमति आवश्यक है" : "Administrator access required"}
        description={
          hi
            ? "यह अनुभाग अस्पताल निर्देशिका और ऑडिट ट्रेल का प्रबंधन करता है। आपके खाते के पास एडमिन अधिकार नहीं हैं।"
            : "This area manages the provider directory and its audit trail. Your account does not have administrator access."
        }
        action={
          <ButtonLink href="/care-plan" variant="outline">
            {hi ? "मेरी इलाज योजना पर जाएं" : "Go to my care plan"}
          </ButtonLink>
        }
      />
    );
  }

  return <>{children}</>;
}
