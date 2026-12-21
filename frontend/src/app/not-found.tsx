import { Compass } from "lucide-react";
import type { Metadata } from "next";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/primitives";

export const metadata: Metadata = {
  title: "Page not found",
};

export default function NotFound() {
  return (
    <div className="page-shell py-14 sm:py-20">
      <EmptyState
        icon={Compass}
        title="We could not find that page"
        description="The link may be out of date, or the provider or page may have moved. Try searching the directory, estimating a cost, or heading back to the home page."
        action={
          <>
            <ButtonLink href="/">Go to home</ButtonLink>
            <ButtonLink href="/providers" variant="outline">
              Find providers
            </ButtonLink>
            <ButtonLink href="/estimator" variant="outline">
              Cost estimator
            </ButtonLink>
          </>
        }
      />
      <p className="mt-6 text-center text-sm text-muted-foreground">
        Looking for urgent medical help? Call{" "}
        <a href="tel:108" className="font-semibold text-destructive underline underline-offset-2">
          108
        </a>{" "}
        or go to the nearest emergency department.
      </p>
    </div>
  );
}
