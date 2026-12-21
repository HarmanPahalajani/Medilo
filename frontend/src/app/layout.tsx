import "@fontsource/plus-jakarta-sans/400.css";
import "@fontsource/plus-jakarta-sans/600.css";
import "@fontsource/plus-jakarta-sans/700.css";
import "@fontsource/noto-sans-devanagari/400.css";
import "@fontsource/noto-sans-devanagari/600.css";
import "@fontsource/noto-sans-devanagari/700.css";
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { EmergencyBanner } from "@/components/emergency-banner";
import { MobileBottomNav } from "@/components/mobile-bottom-nav";
import { OfflineIndicator, PWASetup } from "@/components/pwa-controls";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { AuthProvider } from "@/lib/auth-context";
import { LanguageProvider } from "@/lib/language-context";
import { getServerLocale } from "@/lib/server-locale";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Medilo — Know the real cost of care.",
    template: "%s · Medilo",
  },
  description:
    "Know the real cost of care. A healthcare navigator for Tier 2 and Tier 3 India: find source-linked provider locations, estimate indicative costs, get safe guidance, and keep a private care plan.",
  applicationName: "Medilo",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "32x32", type: "image/x-icon" },
      { url: "/logo-mark.png", sizes: "256x256", type: "image/png" },
      { url: "/pwa-192x192.png", sizes: "192x192", type: "image/png" },
      { url: "/pwa-512x512.png", sizes: "512x512", type: "image/png" },
    ],
    shortcut: ["/favicon.ico"],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Medilo",
  },
  openGraph: {
    title: "Medilo — Know the real cost of care.",
    description:
      "Compare indicative treatment costs, find hospitals and diagnostics across Tier 2 & Tier 3 India, and keep a private care plan.",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#0E4D4B",
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const initialLang = await getServerLocale();
  return (
    <html lang={initialLang}>
      <body className="min-h-screen antialiased pb-20 lg:pb-0">
        <a
          href="#main-content"
          className="sr-only z-50 rounded-xl bg-primary px-4 py-3 text-sm font-medium text-primary-foreground focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
        >
          {initialLang === "hi" ? "मुख्य सामग्री पर जाएं" : "Skip to main content"}
        </a>

        <LanguageProvider initialLang={initialLang}>
          <AuthProvider>
            <PWASetup />
            <SiteHeader />
            <EmergencyBanner />
            <OfflineIndicator />

            <main id="main-content" tabIndex={-1} className="min-h-[60vh] pb-8 pt-6 focus:outline-none sm:pt-8">
              {children}
            </main>

            <SiteFooter />
            <MobileBottomNav />
          </AuthProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
