"use client";

import { RotateCcw, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useEffect } from "react";
import { Button, ButtonLink } from "@/components/ui/button";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // The browser console is fine for demo diagnostics; nothing is sent to a server.
    console.error("Unexpected page error", error);
  }, [error]);

  return (
    <div className="page-shell py-14 sm:py-20">
      <div className="surface-card mx-auto flex max-w-xl flex-col items-center gap-4 px-6 py-12 text-center">
        <span className="flex size-12 items-center justify-center rounded-2xl bg-destructive/10 text-destructive">
          <TriangleAlert className="size-6" aria-hidden="true" />
        </span>
        <h1 className="text-2xl font-semibold sm:text-3xl">Something went wrong on this page</h1>
        <p className="max-w-md text-pretty text-sm leading-relaxed text-ink-soft">
          An unexpected error stopped this page from loading. Your account and saved data are not affected. Try
          again, or go back to a safe starting point.
        </p>
        {error.digest ? (
          <p className="text-xs text-muted-foreground">
            Reference: <code className="rounded bg-muted px-1.5 py-0.5">{error.digest}</code>
          </p>
        ) : null}
        <div className="mt-1 flex flex-wrap justify-center gap-2">
          <Button onClick={reset}>
            <RotateCcw aria-hidden="true" />
            Try again
          </Button>
          <ButtonLink href="/" variant="outline">
            Go to home
          </ButtonLink>
        </div>
        <p className="mt-2 text-sm text-muted-foreground">
          If this is a medical emergency, call{" "}
          <a href="tel:108" className="font-semibold text-destructive underline underline-offset-2">
            108
          </a>{" "}
          or go to the nearest emergency department.{" "}
          <Link href="/providers" className="font-medium text-primary underline underline-offset-2">
            Browse providers
          </Link>
        </p>
      </div>
    </div>
  );
}
