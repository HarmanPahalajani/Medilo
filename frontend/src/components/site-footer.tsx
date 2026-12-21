import { Phone } from "lucide-react";
import Link from "next/link";

const TOOL_LINKS = [
  { href: "/providers", label: "Find care" },
  { href: "/estimator", label: "Cost estimator" },
  { href: "/schemes", label: "Govt schemes" },
  { href: "/assistant", label: "Care guide" },
  { href: "/care-plan", label: "Care plan" },
];

const PRIVACY_LINKS = [
  { href: "/bill-review", label: "Bill audit" },
  { href: "/profile", label: "Family profiles" },
  { href: "/privacy", label: "Privacy, consent & data" },
  { href: "/login", label: "Sign in" },
];

export function SiteFooter() {
  return (
    <footer className="mt-16 bg-[#0a2e2d] text-[#f4f7f6]">
      <div className="page-shell grid gap-10 py-12 md:grid-cols-[1.4fr_1fr_1fr]">
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <img
              src="/medilo-mark.svg"
              alt=""
              width={36}
              height={36}
              className="size-9 rounded-xl"
            />
            <span className="text-xl font-bold tracking-tight text-white">Medilo</span>
          </div>
          <p className="max-w-sm text-base leading-relaxed text-[#c6d5d2]">
            Calm healthcare navigation for Tier 2 and Tier 3 India: find care, check typical
            treatment costs, and plan next steps without medical guesswork.
          </p>
          <p className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-sm text-[#f4f7f6]">
            <Phone className="size-4 shrink-0 text-[#ff7858]" aria-hidden="true" />
            <span>
              Medical emergency? Call{" "}
              <a
                href="tel:108"
                className="inline-flex min-h-11 items-center font-bold text-white underline underline-offset-4"
              >
                108
              </a>{" "}
              or{" "}
              <a
                href="tel:112"
                className="inline-flex min-h-11 items-center font-bold text-white underline underline-offset-4"
              >
                112
              </a>
              .
            </span>
          </p>
        </div>

        <nav aria-label="Tools">
          <h2 className="text-sm font-semibold text-[#c6d5d2]">Tools</h2>
          <ul className="mt-2 space-y-1 text-base">
            {TOOL_LINKS.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className="inline-flex min-h-11 items-center rounded-lg px-1 text-[#f4f7f6] transition-colors hover:text-white hover:underline hover:underline-offset-4"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <nav aria-label="Privacy and sources">
          <h2 className="text-sm font-semibold text-[#c6d5d2]">Privacy &amp; sources</h2>
          <ul className="mt-2 space-y-1 text-base">
            {PRIVACY_LINKS.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className="inline-flex min-h-11 items-center rounded-lg px-1 text-[#f4f7f6] transition-colors hover:text-white hover:underline hover:underline-offset-4"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      <div className="border-t border-white/10">
        <div className="page-shell flex flex-col gap-2 py-4 text-sm leading-relaxed text-[#c6d5d2] sm:flex-row sm:items-center sm:justify-between">
          <p>
            Locations come from OpenStreetMap — confirm exact address and fees by phone before
            travelling. Medilo does not diagnose, prescribe, or guarantee prices.{" "}
            <a
              href="https://www.openstreetmap.org/copyright"
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-11 items-center underline underline-offset-4"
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
