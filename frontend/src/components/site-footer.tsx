import { Phone } from "lucide-react";
import Link from "next/link";

const EXPLORE_LINKS = [
  { href: "/providers", label: "Find care" },
  { href: "/estimator", label: "Cost estimator" },
  { href: "/assistant", label: "Assistant & care guide" },
  { href: "/care-plan", label: "My care plan" },
  { href: "/saved-providers", label: "Saved providers" },
];

const TRUST_LINKS = [
  { href: "/privacy", label: "Privacy, consent & data" },
  { href: "/assistant#disclaimer", label: "Medical disclaimer" },
  { href: "/register", label: "Create a private account" },
  { href: "/login", label: "Sign in" },
];

export function SiteFooter() {
  return (
    <footer className="mt-20 bg-[#0f2c28] text-[#d8e6e1]">
      <div className="page-shell grid gap-10 py-12 md:grid-cols-[1.4fr_1fr_1fr]">
        <div className="space-y-4">
          <div className="flex items-center gap-2.5">
            <span className="flex size-9 items-center justify-center rounded-xl bg-white p-1 shadow-xs">
              <img src="/logo-mark.png" alt="" width={28} height={28} className="size-7 object-contain" />
            </span>
            <span className="font-display text-xl font-semibold text-white">Medilo</span>
          </div>
          <p className="max-w-sm text-sm leading-relaxed text-[#b9cfc8]">
            A calm healthcare navigator for Tier 2 and Tier 3 India: find care, understand indicative
            costs, and organise your next steps — without pretending to be a doctor.
          </p>
          <p className="inline-flex items-start gap-2 rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5 text-sm text-[#e7f0ed]">
            <Phone className="mt-0.5 size-4 shrink-0 text-[#ffb4a8]" aria-hidden="true" />
            <span>
              Medical emergency? Call{" "}
              <a href="tel:108" className="font-semibold text-white underline underline-offset-2">
                108
              </a>{" "}
              or go to the nearest emergency department.
            </span>
          </p>
        </div>

        <nav aria-label="Explore">
          <h2 className="font-sans text-xs font-semibold uppercase tracking-[0.16em] text-[#8fb3a8]">
            Explore
          </h2>
          <ul className="mt-3 space-y-2 text-sm">
            {EXPLORE_LINKS.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className="rounded-sm text-[#d8e6e1] transition-colors hover:text-white hover:underline hover:underline-offset-4"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <nav aria-label="Trust and safety">
          <h2 className="font-sans text-xs font-semibold uppercase tracking-[0.16em] text-[#8fb3a8]">
            Trust &amp; safety
          </h2>
          <ul className="mt-3 space-y-2 text-sm">
            {TRUST_LINKS.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className="rounded-sm text-[#d8e6e1] transition-colors hover:text-white hover:underline hover:underline-offset-4"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      <div className="border-t border-white/10">
        <div className="page-shell flex flex-col gap-2 py-5 text-xs leading-relaxed text-[#9db9b0] sm:flex-row sm:items-center sm:justify-between">
          <p>
            Provider locations are community-mapped and may be incomplete. Medilo does not
            verify clinical qualifications, diagnose, prescribe, or guarantee prices or outcomes.{" "}
            <a
              href="https://www.openstreetmap.org/copyright"
              target="_blank"
              rel="noreferrer"
              className="underline underline-offset-2"
            >
              © OpenStreetMap contributors
            </a>
          </p>
          <p className="shrink-0">© 2026 Medilo</p>
        </div>
      </div>
    </footer>
  );
}
