import { Compass } from "lucide-react";
import type { Metadata } from "next";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/primitives";
import { getServerLocale } from "@/lib/server-locale";

export const metadata: Metadata = {
  title: "Page not found",
};

export default async function NotFound() {
  const lang = await getServerLocale();
  const hi = lang === "hi";
  return (
    <div className="page-shell py-14 sm:py-20">
      <EmptyState
        icon={Compass}
        title={hi ? "यह पेज नहीं मिला" : "We could not find that page"}
        description={
          hi
            ? "यह लिंक पुराना हो सकता है या पेज हटाया जा चुका है। निर्देशिका खोजें, खर्च अनुमान देखें या होम पेज पर वापस जाएं।"
            : "The link may be out of date, or the provider or page may have moved. Try searching the directory, estimating a cost, or heading back to the home page."
        }
        action={
          <>
            <ButtonLink href="/">{hi ? "होम पर जाएं" : "Go to home"}</ButtonLink>
            <ButtonLink href="/providers" variant="outline">
              {hi ? "अस्पताल खोजें" : "Find providers"}
            </ButtonLink>
            <ButtonLink href="/estimator" variant="outline">
              {hi ? "खर्च अनुमान" : "Cost estimator"}
            </ButtonLink>
          </>
        }
      />
      <p className="mt-6 text-center text-sm text-muted-foreground">
        {hi ? "तत्काल चिकित्सा सहायता के लिए कॉल करें " : "Looking for urgent medical help? Call "}
        <a href="tel:108" className="font-semibold text-destructive underline underline-offset-2">
          108
        </a>{" "}
        {hi ? "या नजदीकी आपातकालीन विभाग जाएं।" : "or go to the nearest emergency department."}
      </p>
    </div>
  );
}
