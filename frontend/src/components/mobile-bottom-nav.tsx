"use client";

import {
  Calculator,
  CalendarCheck,
  Hospital,
  Menu,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { useLanguage } from "@/lib/language-context";
import { cn } from "@/lib/utils";

function isActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function MobileBottomNav() {
  const pathname = usePathname() ?? "/";
  const { user } = useAuth();
  const { lang } = useLanguage();
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

  const tabs = [
    { href: "/providers", label: lang === "hi" ? "खोजें" : "Find care", icon: Hospital },
    { href: "/estimator", label: lang === "hi" ? "खर्च" : "Costs", icon: Calculator },
    { href: "/care-plan", label: lang === "hi" ? "योजना" : "Plan", icon: CalendarCheck },
  ] as const;

  const moreLinks = [
    { href: "/schemes", label: lang === "hi" ? "सरकारी योजनाएं" : "Govt schemes" },
    { href: "/assistant", label: lang === "hi" ? "देखभाल मदद" : "Care guide" },
    { href: "/bill-review", label: lang === "hi" ? "बिल जांच" : "Bill audit" },
    { href: "/saved-providers", label: lang === "hi" ? "सहेजे अस्पताल" : "Saved hospitals" },
    { href: "/profile", label: lang === "hi" ? "परिवार प्रोफ़ाइल" : "Family profiles" },
    { href: "/privacy", label: lang === "hi" ? "गोपनीयता व डेटा" : "Privacy & data" },
    ...(user?.role === "admin"
      ? [{ href: "/admin", label: lang === "hi" ? "एडमिन" : "Admin console" }]
      : []),
  ];

  return (
    <>
      {drawerOpen ? (
        <div
          className="fixed inset-0 z-50 bg-black/30 lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="More Medilo tools"
        >
          <div className="absolute inset-x-0 bottom-16 rounded-t-2xl border-t border-border bg-card p-4 shadow-xl">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-base font-semibold text-foreground">
                {lang === "hi" ? "अन्य सेवाएं" : "More tools"}
              </span>
              <button
                type="button"
                aria-label="Close menu"
                onClick={() => setDrawerOpen(false)}
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl hover:bg-muted"
              >
                <X className="size-5" aria-hidden="true" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {moreLinks.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex min-h-11 items-center rounded-xl border border-border px-3 text-sm font-medium",
                    isActive(pathname, item.href)
                      ? "bg-secondary text-primary"
                      : "bg-background text-foreground",
                  )}
                >
                  {item.label}
                </Link>
              ))}
            </div>
          </div>
        </div>
      ) : null}

      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card lg:hidden"
      >
        <div className="mx-auto grid h-16 max-w-md grid-cols-4 items-center px-2">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = isActive(pathname, tab.href);
            return (
              <Link
                key={tab.href}
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-xl text-xs font-semibold",
                  active ? "text-primary" : "text-muted-foreground",
                )}
              >
                <Icon className="size-5" aria-hidden="true" />
                <span>{tab.label}</span>
              </Link>
            );
          })}
          <button
            type="button"
            aria-expanded={drawerOpen}
            onClick={() => setDrawerOpen((v) => !v)}
            className={cn(
              "flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-xl text-xs font-semibold",
              drawerOpen ? "text-primary" : "text-muted-foreground",
            )}
          >
            <Menu className="size-5" aria-hidden="true" />
            <span>{lang === "hi" ? "अधिक" : "More"}</span>
          </button>
        </div>
      </nav>
    </>
  );
}
