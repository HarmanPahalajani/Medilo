"use client";

import {
  ChevronDown,
  Languages,
  LogOut,
  Phone,
  ShieldCheck,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Button, ButtonLink } from "@/components/ui/button";
import { useAuth } from "@/lib/auth-context";
import { useLanguage } from "@/lib/language-context";
import { cn } from "@/lib/utils";

function isActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function SiteHeader() {
  const pathname = usePathname() ?? "/";
  const { user, loading, logout } = useAuth();
  const { lang, toggleLang } = useLanguage();
  const [moreOpen, setMoreOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const moreRef = useRef<HTMLDivElement>(null);

  const primaryNav = [
    { href: "/providers", label: lang === "hi" ? "अस्पताल खोजें" : "Find care" },
    { href: "/estimator", label: lang === "hi" ? "खर्च अनुमान" : "Cost estimator" },
    { href: "/schemes", label: lang === "hi" ? "सरकारी योजनाएं" : "Schemes" },
    { href: "/assistant", label: lang === "hi" ? "देखभाल मदद" : "Care guide" },
    { href: "/care-plan", label: lang === "hi" ? "इलाज योजना" : "Care plan" },
  ] as const;

  const moreNav = [
    { href: "/bill-review", label: lang === "hi" ? "बिल जांच" : "Bill audit" },
    { href: "/saved-providers", label: lang === "hi" ? "सहेजे अस्पताल" : "Saved hospitals" },
    { href: "/profile", label: lang === "hi" ? "परिवार प्रोफ़ाइल" : "Family profiles" },
    { href: "/privacy", label: lang === "hi" ? "गोपनीयता व डेटा" : "Privacy & data" },
    ...(user?.role === "admin"
      ? [{ href: "/admin", label: lang === "hi" ? "एडमिन" : "Admin console" }]
      : []),
  ];

  useEffect(() => {
    setMoreOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!moreOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (moreRef.current && !moreRef.current.contains(e.target as Node)) {
        setMoreOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMoreOpen(false);
    };
    window.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [moreOpen]);

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await logout();
      setMoreOpen(false);
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-card">
      <div className="page-shell flex h-16 items-center justify-between gap-3">
        <Link
          href="/"
          className="flex shrink-0 items-center gap-2.5 rounded-xl py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label="Medilo home"
        >
          <img
            src="/medilo-mark.svg"
            alt=""
            width={36}
            height={36}
            className="size-9 rounded-xl"
          />
          <span className="text-xl font-bold tracking-tight text-primary">Medilo</span>
        </Link>

        <nav aria-label="Primary" className="hidden items-center gap-1 lg:flex">
          {primaryNav.map((item) => {
            const active = isActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "inline-flex min-h-11 items-center whitespace-nowrap rounded-xl px-3 text-sm font-semibold transition-colors",
                  active
                    ? "bg-secondary text-primary"
                    : "text-ink-soft hover:bg-muted hover:text-foreground",
                )}
              >
                {item.label}
              </Link>
            );
          })}

          <div ref={moreRef} className="relative">
            <button
              type="button"
              aria-expanded={moreOpen}
              aria-haspopup="menu"
              onClick={() => setMoreOpen((v) => !v)}
              className="inline-flex min-h-11 items-center gap-1 whitespace-nowrap rounded-xl px-3 text-sm font-semibold text-ink-soft transition-colors hover:bg-muted hover:text-foreground"
            >
              {lang === "hi" ? "अधिक" : "More"}
              <ChevronDown className="size-4" aria-hidden="true" />
            </button>
            {moreOpen ? (
              <div
                role="menu"
                className="absolute right-0 top-12 z-50 w-56 rounded-2xl border border-border bg-card p-1.5 shadow-lg"
              >
                {moreNav.map((item) => (
                  <Link
                    key={item.href}
                    role="menuitem"
                    href={item.href}
                    className={cn(
                      "flex min-h-11 items-center rounded-xl px-3 text-sm font-medium transition-colors",
                      isActive(pathname, item.href)
                        ? "bg-secondary text-primary"
                        : "text-foreground hover:bg-muted",
                    )}
                  >
                    {item.label}
                  </Link>
                ))}
              </div>
            ) : null}
          </div>
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          <Link
            href="/emergency"
            className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[#b3261e]/35 bg-[#fdf0ee] px-3 text-sm font-semibold text-[#6e160f] lg:hidden"
          >
            <Phone className="size-4 text-[#b3261e]" aria-hidden="true" />
            SOS
          </Link>

          <button
            type="button"
            onClick={toggleLang}
            aria-label={lang === "en" ? "Switch to Hindi" : "Switch to English"}
            className="inline-flex min-h-11 items-center gap-1.5 whitespace-nowrap rounded-xl border border-input bg-card px-3 text-sm font-semibold text-foreground transition-colors hover:bg-muted"
          >
            <Languages className="size-4 text-primary" aria-hidden="true" />
            <span>{lang === "en" ? "हिंदी" : "EN"}</span>
          </button>

          {!loading && user ? (
            <div className="flex items-center gap-2">
              <Link
                href="/care-plan"
                className="hidden min-h-11 items-center gap-1.5 whitespace-nowrap rounded-xl bg-secondary px-3 text-sm font-semibold text-primary sm:inline-flex"
              >
                <ShieldCheck className="size-4" aria-hidden="true" />
                {user.fullName.split(" ")[0]}
              </Link>
              <Button
                type="button"
                variant="outline"
                size="md"
                loading={signingOut}
                onClick={handleSignOut}
              >
                <LogOut className="size-4" aria-hidden="true" />
                <span className="hidden sm:inline">{lang === "hi" ? "साइन आउट" : "Sign out"}</span>
              </Button>
            </div>
          ) : (
            <ButtonLink href="/login" size="md" className="whitespace-nowrap">
              {lang === "hi" ? "साइन इन" : "Sign in"}
            </ButtonLink>
          )}
        </div>
      </div>
    </header>
  );
}
