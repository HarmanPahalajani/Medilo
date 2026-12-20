import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Phone } from "lucide-react";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { AuthProvider } from "@/lib/auth-context";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Swasthya Setu — find care, estimate costs, plan ahead",
    template: "%s · Swasthya Setu",
  },
  description:
    "A healthcare navigator for India: find source-linked provider locations, see verified prices where available, get safe guidance, and keep a private care plan.",
  applicationName: "Swasthya Setu",
};

export const viewport: Viewport = {
  themeColor: "#f5f7f2",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">
        <a
          href="#main-content"
          className="sr-only z-50 rounded-xl bg-primary px-4 py-3 text-sm font-medium text-primary-foreground focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
        >
          Skip to main content
        </a>

        <AuthProvider>
          <div className="border-b border-destructive/15 bg-[#fdf1ef] text-[#5f1a14]">
            <div className="page-shell flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 py-1.5 text-center text-xs sm:text-sm">
              <Phone className="size-3.5 shrink-0" aria-hidden="true" />
              <span>
                <strong className="font-semibold">Medical emergency?</strong> Call{" "}
                <a href="tel:108" className="font-bold underline underline-offset-2">
                  108
                </a>{" "}
                — don&apos;t wait for an app.
              </span>
            </div>
          </div>

          <SiteHeader />

          <main id="main-content" tabIndex={-1} className="min-h-[60vh] pb-8 pt-8 focus:outline-none sm:pt-10">
            {children}
          </main>

          <SiteFooter />
        </AuthProvider>
      </body>
    </html>
  );
}
