"use client";

import {
  Bookmark,
  Calculator,
  ClipboardList,
  HeartPulse,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageCircleHeart,
  Search,
  ShieldCheck,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { useAuth } from "@/lib/auth-context";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/providers", label: "Find care", icon: Search },
  { href: "/estimator", label: "Cost estimator", icon: Calculator },
  { href: "/assistant", label: "Assistant", icon: MessageCircleHeart },
  { href: "/care-plan", label: "Care plan", icon: ClipboardList },
  { href: "/saved-providers", label: "Saved", icon: Bookmark },
] as const;

function isActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function SiteHeader() {
  const pathname = usePathname() ?? "/";
  const { user, loading, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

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

  const adminItem = user?.role === "admin" ? { href: "/admin", label: "Admin", icon: LayoutDashboard } : null;

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/92 backdrop-blur supports-[backdrop-filter]:bg-background/80">
      <div className="page-shell flex h-16 items-center justify-between gap-3">
        <Link
          href="/"
          className="group flex items-center gap-2.5 rounded-xl py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          aria-label="Swasthya Setu home"
        >
          <span className="flex size-10 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm transition group-hover:bg-primary-hover">
            <HeartPulse className="size-5" aria-hidden="true" />
          </span>
          <span className="flex flex-col leading-none">
            <span className="font-display text-xl font-semibold tracking-tight text-foreground">
              Swasthya Setu
            </span>
            <span className="mt-0.5 hidden text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground sm:block">
              Care navigator · India
            </span>
          </span>
        </Link>

        <nav aria-label="Primary" className="hidden items-center gap-1 lg:flex">
          {NAV_ITEMS.map((item) => {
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
              Admin
            </Link>
          ) : null}
        </nav>

        <div className="hidden items-center gap-2 lg:flex">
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
                Sign out
              </Button>
            </>
          ) : (
            <>
              <ButtonLink href="/login" variant="ghost" size="sm">
                Sign in
              </ButtonLink>
              <ButtonLink href="/register" size="sm">
                Create account
              </ButtonLink>
            </>
          )}
        </div>

        <button
          type="button"
          className="inline-flex size-11 items-center justify-center rounded-xl border border-border bg-card text-foreground lg:hidden"
          aria-expanded={open}
          aria-controls="mobile-navigation"
          aria-label={open ? "Close navigation menu" : "Open navigation menu"}
          onClick={() => setOpen((value) => !value)}
        >
          {open ? <X className="size-5" aria-hidden="true" /> : <Menu className="size-5" aria-hidden="true" />}
        </button>
      </div>

      {open ? (
        <div
          id="mobile-navigation"
          className="border-t border-border bg-background shadow-[0_24px_40px_-24px_rgba(18,42,39,0.35)] lg:hidden"
        >
          <nav aria-label="Mobile" className="page-shell flex flex-col gap-1 py-4">
            {NAV_ITEMS.map((item) => {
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

            <div className="mt-3 border-t border-border pt-4">
              {loading ? (
                <div className="h-11 animate-pulse rounded-xl bg-muted" aria-hidden="true" />
              ) : user ? (
                <div className="flex flex-col gap-3">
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
                    Sign out
                  </Button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <ButtonLink href="/login" variant="outline">
                    Sign in
                  </ButtonLink>
                  <ButtonLink href="/register">Create account</ButtonLink>
                </div>
              )}
            </div>
          </nav>
        </div>
      ) : null}
    </header>
  );
}
