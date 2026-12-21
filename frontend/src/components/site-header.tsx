"use client";

import {
  Bookmark,
  Calculator,
  ClipboardList,
  FileSpreadsheet,
  Languages,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageCircleHeart,
  PhoneCall,
  Search,
  ShieldCheck,
  UserRound,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { PWAInstallButton } from "@/components/pwa-controls";
import { Badge } from "@/components/ui/badge";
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
  const { lang, toggleLang, t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const navItems = [
    { href: "/providers", label: t("nav.findCare"), icon: Search },
    { href: "/estimator", label: t("nav.estimator"), icon: Calculator },
    { href: "/schemes", label: lang === "hi" ? "योजनाएं" : "Schemes", icon: ShieldCheck },
    { href: "/bill-review", label: lang === "hi" ? "बिल जांच" : "Bill Audit", icon: FileSpreadsheet },
    { href: "/emergency", label: lang === "hi" ? "आपातकाल" : "SOS", icon: PhoneCall },
    { href: "/assistant", label: t("nav.assistant"), icon: MessageCircleHeart },
    { href: "/care-plan", label: t("nav.carePlan"), icon: ClipboardList },
    { href: "/profile", label: lang === "hi" ? "प्रोफ़ाइल" : "Profiles", icon: UserRound },
    { href: "/saved-providers", label: t("nav.saved"), icon: Bookmark },
  ] as const;

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await logout();
      setOpen(false);
    } finally {
      setSigningOut(false);
    }
  };

  const adminItem =
    user?.role === "admin" ? { href: "/admin", label: t("nav.admin"), icon: LayoutDashboard } : null;

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/92 backdrop-blur supports-[backdrop-filter]:bg-background/80">
      <div className="page-shell flex h-16 items-center justify-between gap-3">
        <Link
          href="/"
          className="group flex items-center gap-2.5 rounded-xl py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          aria-label="Medilo home"
        >
          <span className="flex size-10 items-center justify-center rounded-xl border border-border/80 bg-white p-1 shadow-xs transition group-hover:border-primary/40">
            <img src="/logo-mark.png" alt="" width={32} height={32} className="size-8 object-contain" />
          </span>
          <span className="flex flex-col leading-none">
            <span className="font-display text-xl font-semibold tracking-tight text-foreground">
              {t("brand.name")}
            </span>
            <span className="mt-0.5 hidden text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground sm:block">
              {t("brand.subtitle")}
            </span>
          </span>
        </Link>

        <nav aria-label="Primary" className="hidden items-center gap-1 lg:flex">
          {navItems.map((item) => {
            const active = isActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "rounded-full px-3.5 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  active ? "bg-sage text-primary" : "text-ink-soft hover:bg-muted hover:text-foreground",
                )}
              >
                {item.label}
              </Link>
            );
          })}
          {adminItem ? (
            <Link
              href={adminItem.href}
              aria-current={isActive(pathname, adminItem.href) ? "page" : undefined}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                isActive(pathname, adminItem.href)
                  ? "bg-sage text-primary"
                  : "text-ink-soft hover:bg-muted hover:text-foreground",
              )}
            >
              <ShieldCheck className="size-4" aria-hidden="true" />
              {adminItem.label}
            </Link>
          ) : null}
        </nav>

        <div className="hidden items-center gap-2 lg:flex">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={toggleLang}
            aria-label={lang === "en" ? "Switch language to Hindi" : "Switch language to English"}
          >
            <Languages className="size-4" aria-hidden="true" />
            <span>{lang === "en" ? "हिंदी" : "EN"}</span>
          </Button>
          <PWAInstallButton />
          {loading ? (
            <div className="h-9 w-28 animate-pulse rounded-full bg-muted" aria-hidden="true" />
          ) : user ? (
            <>
              <span className="flex max-w-40 items-center gap-2 truncate text-sm text-ink-soft" title={user.email}>
                <span className="truncate font-medium text-foreground">{user.fullName}</span>
                {user.role === "admin" ? (
                  <Badge tone="teal" size="sm">
                    Admin
                  </Badge>
                ) : null}
              </span>
              <Button variant="ghost" size="sm" onClick={handleSignOut} loading={signingOut}>
                {signingOut ? null : <LogOut aria-hidden="true" />}
                {t("auth.signOut")}
              </Button>
            </>
          ) : (
            <>
              <ButtonLink href="/login" variant="ghost" size="sm">
                {t("auth.signIn")}
              </ButtonLink>
              <ButtonLink href="/register" size="sm">
                {t("auth.createAccount")}
              </ButtonLink>
            </>
          )}
        </div>

        <div className="flex items-center gap-1.5 lg:hidden">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={toggleLang}
            aria-label={lang === "en" ? "Switch language to Hindi" : "Switch language to English"}
          >
            <Languages className="size-4" aria-hidden="true" />
            <span>{lang === "en" ? "हिंदी" : "EN"}</span>
          </Button>
          <button
            type="button"
            className="inline-flex size-11 items-center justify-center rounded-xl border border-border bg-card text-foreground"
            aria-expanded={open}
            aria-controls="mobile-navigation"
            aria-label={open ? "Close navigation menu" : "Open navigation menu"}
            onClick={() => setOpen((value) => !value)}
          >
            {open ? <X className="size-5" aria-hidden="true" /> : <Menu className="size-5" aria-hidden="true" />}
          </button>
        </div>
      </div>

      {open ? (
        <div
          id="mobile-navigation"
          className="border-t border-border bg-background shadow-[0_24px_40px_-24px_rgba(18,42,39,0.35)] lg:hidden"
        >
          <nav aria-label="Mobile" className="page-shell flex flex-col gap-1 py-4">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = isActive(pathname, item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex min-h-12 items-center gap-3 rounded-xl px-3.5 text-base font-medium transition-colors",
                    active ? "bg-sage text-primary" : "text-foreground hover:bg-muted",
                  )}
                >
                  <Icon className="size-5 text-primary" aria-hidden="true" />
                  {item.label}
                </Link>
              );
            })}
            {adminItem ? (
              <Link
                href={adminItem.href}
                aria-current={isActive(pathname, adminItem.href) ? "page" : undefined}
                className={cn(
                  "flex min-h-12 items-center gap-3 rounded-xl px-3.5 text-base font-medium transition-colors",
                  isActive(pathname, adminItem.href) ? "bg-sage text-primary" : "text-foreground hover:bg-muted",
                )}
              >
                <adminItem.icon className="size-5 text-primary" aria-hidden="true" />
                {adminItem.label}
              </Link>
            ) : null}

            <div className="mt-3 flex items-center justify-between gap-2 border-t border-border pt-4">
              <PWAInstallButton />
              {loading ? (
                <div className="h-11 flex-1 animate-pulse rounded-xl bg-muted" aria-hidden="true" />
              ) : user ? (
                <div className="flex flex-1 flex-col gap-3">
                  <div className="px-1 text-sm">
                    <p className="font-medium text-foreground">
                      {user.fullName}{" "}
                      {user.role === "admin" ? (
                        <Badge tone="teal" size="sm" className="ml-1 align-middle">
                          Admin
                        </Badge>
                      ) : null}
                    </p>
                    <p className="break-all text-muted-foreground">{user.email}</p>
                  </div>
                  <Button variant="outline" onClick={handleSignOut} loading={signingOut} className="w-full">
                    {signingOut ? null : <LogOut aria-hidden="true" />}
                    {t("auth.signOut")}
                  </Button>
                </div>
              ) : (
                <div className="grid flex-1 grid-cols-2 gap-2">
                  <ButtonLink href="/login" variant="outline">
                    {t("auth.signIn")}
                  </ButtonLink>
                  <ButtonLink href="/register">{t("auth.createAccount")}</ButtonLink>
                </div>
              )}
            </div>
          </nav>
        </div>
      ) : null}
    </header>
  );
}
