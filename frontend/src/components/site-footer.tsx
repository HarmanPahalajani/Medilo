import { Phone } from "lucide-react";
import Link from "next/link";
import { getServerLocale } from "@/lib/server-locale";

export async function SiteFooter() {
  const lang = await getServerLocale();
  const hi = lang === "hi";

  const toolLinks = [
    { href: "/providers", label: hi ? "अस्पताल खोजें" : "Find care" },
    { href: "/estimator", label: hi ? "खर्च अनुमान" : "Cost estimator" },
    { href: "/schemes", label: hi ? "सरकारी योजनाएं" : "Govt schemes" },
    { href: "/assistant", label: hi ? "देखभाल मदद" : "Care guide" },
    { href: "/care-plan", label: hi ? "इलाज योजना" : "Care plan" },
  ];

  const privacyLinks = [
    { href: "/bill-review", label: hi ? "बिल जांच" : "Bill audit" },
    { href: "/profile", label: hi ? "परिवार प्रोफ़ाइल" : "Family profiles" },
    { href: "/privacy", label: hi ? "गोपनीयता, सहमति व डेटा" : "Privacy, consent & data" },
    { href: "/login", label: hi ? "साइन इन" : "Sign in" },
  ];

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
            {hi
              ? "टियर 2 और टियर 3 भारत के लिए शांत और स्पष्ट स्वास्थ्य मार्गदर्शन: अस्पताल खोजें, इलाज का संभावित खर्च जानें और बिना अनुमान लगाए अगले कदम तय करें।"
              : "Calm healthcare navigation for Tier 2 and Tier 3 India: find care, check typical treatment costs, and plan next steps without medical guesswork."}
          </p>
          <p className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-sm text-[#f4f7f6]">
            <Phone className="size-4 shrink-0 text-[#ff7858]" aria-hidden="true" />
            <span>
              {hi ? "मेडिकल इमरजेंसी? कॉल करें " : "Medical emergency? Call "}
              <a
                href="tel:108"
                className="inline-flex min-h-11 items-center font-bold text-white underline underline-offset-4"
              >
                108
              </a>{" "}
              {hi ? "या " : "or "}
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

        <nav aria-label={hi ? "उपकरण" : "Tools"}>
          <h2 className="text-sm font-semibold text-[#c6d5d2]">{hi ? "उपकरण" : "Tools"}</h2>
          <ul className="mt-2 space-y-1 text-base">
            {toolLinks.map((link) => (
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

        <nav aria-label={hi ? "गोपनीयता और स्रोत" : "Privacy and sources"}>
          <h2 className="text-sm font-semibold text-[#c6d5d2]">
            {hi ? "गोपनीयता और स्रोत" : "Privacy & sources"}
          </h2>
          <ul className="mt-2 space-y-1 text-base">
            {privacyLinks.map((link) => (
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
            {hi
              ? "स्थान जानकारी OpenStreetMap से ली गई है — यात्रा से पहले पता और शुल्क फ़ोन पर अवश्य जांच लें। Medilo बीमारी का निदान, दवा की सलाह या मूल्य की गारंटी नहीं देता। "
              : "Locations come from OpenStreetMap — confirm exact address and fees by phone before travelling. Medilo does not diagnose, prescribe, or guarantee prices. "}
            <a
              href="https://www.openstreetmap.org/copyright"
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-11 items-center underline underline-offset-4"
            >
              {hi ? "© OpenStreetMap योगदानकर्ता" : "© OpenStreetMap contributors"}
            </a>
          </p>
          <p className="shrink-0">© 2026 Medilo</p>
        </div>
      </div>
    </footer>
  );
}
