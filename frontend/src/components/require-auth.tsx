"use client";

import { LockKeyhole, ShieldAlert } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState, LoadingState } from "@/components/ui/primitives";
import { useAuth } from "@/lib/auth-context";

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
  const router = useRouter();
  const loginHref = `/login?next=${encodeURIComponent(next)}`;

  useEffect(() => {
    if (!loading && !user) {
      router.replace(loginHref);
    }
  }, [loading, user, router, loginHref]);

  if (loading) {
    return <LoadingState label="Checking your session…" />;
  }

  if (!user) {
    return (
      <EmptyState
        icon={LockKeyhole}
        title="Sign in to continue"
        description="This area is private to your Swasthya Setu account. Sign in or create a free account to view it."
        action={
          <>
            <ButtonLink href={loginHref}>Sign in</ButtonLink>
            <ButtonLink href="/register" variant="outline">
              Create account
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
        title="Administrator access required"
        description="This area manages the provider directory and its audit trail. Your account does not have administrator access."
        action={
          <ButtonLink href="/care-plan" variant="outline">
            Go to my care plan
          </ButtonLink>
        }
      />
    );
  }

  return <>{children}</>;
}
