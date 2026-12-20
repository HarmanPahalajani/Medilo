import {
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  Calculator,
  CheckCircle2,
  ClipboardList,
  FileCheck2,
  Languages,
  Lock,
  MapPin,
  MessageCircleHeart,
  Search,
  Sparkles,
  Stethoscope,
} from "lucide-react";
import Link from "next/link";
import ShinyText from "@/components/react-bits/ShinyText";
import SpotlightCard from "@/components/react-bits/SpotlightCard";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Callout, EmergencyCallout } from "@/components/ui/callout";
import { SectionHeading } from "@/components/ui/primitives";

const STEPS = [
  {
    icon: Search,
    title: "Find care that fits",
    body: "Search hospitals, clinics and diagnostics near a city or your location using community-mapped OpenStreetMap data.",
    href: "/providers",
    link: "Search providers",
  },
  {
    icon: Calculator,
    title: "Use source-backed prices",
    body: "Only prices entered with a named source are used. If current provider prices are unavailable, the estimator says so instead of guessing.",
    href: "/estimator",
    link: "Open the cost estimator",
  },
  {
    icon: MessageCircleHeart,
    title: "Ask safely, in your language",
    body: "A guided specialty finder works with no AI key. If an AI provider is configured, answers are labelled; if it isn't, we say so instead of inventing a reply.",
    href: "/assistant",
    link: "Talk to the assistant",
  },
  {
    icon: ClipboardList,
    title: "Leave with a private plan",
    body: "Save providers, appointments, planned expenses and follow-up reminders in one place. Your care plan is visible only to your account.",
    href: "/care-plan",
    link: "See your care plan",
  },
];

const JOURNEY = [
  {
    icon: Search,
    title: "Find a provider",
    body: "Search real mapped facilities around a city or your location; confirm details directly with each provider.",
  },
  {
    icon: Calculator,
    title: "Understand the cost",
    body: "See price data only when a source-backed record is available. No invented tariffs or availability.",
  },
  {
    icon: Bookmark,
    title: "Prepare and follow through",
    body: "Save your shortlist, note questions to ask, plan expenses and set reminders.",
  },
];

const LIVE_DEMO_CITIES = [
  { city: "Jaipur", state: "Rajasthan" },
  { city: "Lucknow", state: "Uttar Pradesh" },
  { city: "Indore", state: "Madhya Pradesh" },
];

export default function LandingPage() {
  return (
    <div className="page-shell space-y-16 sm:space-y-20">
      {/* Hero */}
      <section className="grid items-center gap-10 lg:grid-cols-[1.08fr_0.92fr] lg:gap-14">
        <div className="animate-rise space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-primary/15 bg-sage px-3.5 py-1.5">
            <Sparkles className="size-3.5 text-primary" aria-hidden="true" />
            <ShinyText
              text="For Tier 2 & Tier 3 India"
              color="#0b574f"
              shineColor="#5fb8ab"
              speed={3.6}
              className="text-xs font-semibold uppercase tracking-[0.16em]"
              disabled={false}
            />
          </div>

          <h1 className="text-4xl font-semibold leading-[1.08] sm:text-5xl lg:text-[3.4rem]">
            Find the right care.
            <br />
            Know the likely cost.
            <span className="block text-primary">Move forward with a plan.</span>
          </h1>

          <p className="max-w-xl text-pretty text-lg leading-relaxed text-ink-soft">
            Swasthya Setu helps families in smaller Indian cities find relevant providers, understand
            indicative treatment costs before they commit, and organise the next steps — calmly and
            privately.
          </p>

          <div className="flex flex-wrap gap-3">
            <ButtonLink href="/providers" size="lg">
              <Search aria-hidden="true" />
              Find care near you
            </ButtonLink>
            <ButtonLink href="/estimator" variant="outline" size="lg">
              <Calculator aria-hidden="true" />
              Estimate a cost
            </ButtonLink>
          </div>

          <ul className="flex flex-wrap gap-x-5 gap-y-2 pt-1 text-sm text-ink-soft">
            {["Live map-source search", "English & हिंदी", "No invented prices"].map((item) => (
              <li key={item} className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="size-4 text-primary" aria-hidden="true" />
                {item}
              </li>
            ))}
          </ul>
        </div>

        {/* Right: illustrative care journey */}
        <div className="animate-rise animate-rise-2 relative">
          {/* Soft glow, clipped to a slightly larger frame so it never widens the page on small screens. */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -inset-3 overflow-hidden rounded-[2rem]"
          >
            <div className="absolute -top-2 right-0 size-44 rounded-full bg-[#d8ece5] blur-3xl" />
            <div className="absolute -bottom-4 left-0 size-48 rounded-full bg-[#f7e7c8] blur-3xl" />
          </div>
          <div className="surface-card relative overflow-hidden p-6 sm:p-7">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">
                  A calmer way through care
                </p>
                <h2 className="mt-1.5 text-2xl font-semibold">From worry to a next step</h2>
              </div>
              <Badge tone="teal" className="mt-1 shrink-0">
                OpenStreetMap
              </Badge>
            </div>

            <ol className="mt-6 space-y-5">
              {JOURNEY.map((item, index) => (
                <li key={item.title} className="flex gap-4">
                  <div className="flex flex-col items-center">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-sage text-primary">
                      <item.icon className="size-5" aria-hidden="true" />
                    </span>
                    {index < JOURNEY.length - 1 ? (
                      <span className="mt-1.5 h-full w-px flex-1 bg-border" aria-hidden="true" />
                    ) : null}
                  </div>
                  <div className="pb-1">
                    <p className="text-xs font-semibold text-muted-foreground">Step {index + 1}</p>
                    <h3 className="font-sans text-base font-semibold text-foreground">{item.title}</h3>
                    <p className="mt-0.5 text-sm leading-relaxed text-ink-soft">{item.body}</p>
                  </div>
                </li>
              ))}
            </ol>

            <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl bg-muted px-4 py-3 text-sm text-ink-soft">
              <span className="inline-flex items-center gap-1.5">
                <Stethoscope className="size-4 text-primary" aria-hidden="true" />
                <strong className="font-semibold text-foreground">Live</strong> location search
              </span>
              <span className="inline-flex items-center gap-1.5">
                <FileCheck2 className="size-4 text-primary" aria-hidden="true" />
                <strong className="font-semibold text-foreground">Source</strong> links shown
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Languages className="size-4 text-primary" aria-hidden="true" />
                <strong className="font-semibold text-foreground">No</strong> fabricated listings
              </span>
            </div>
          </div>
        </div>
      </section>

      <section aria-labelledby="live-location-demos" className="space-y-5">
        <div className="max-w-2xl space-y-2">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">
            Explore the live demo
          </p>
          <h2 id="live-location-demos" className="text-2xl font-semibold sm:text-3xl">
            Try a real location search
          </h2>
          <p className="text-pretty text-base text-ink-soft">
            Choose a city to fetch mapped healthcare listings from OpenStreetMap. Results show their
            source and when the data was last checked.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          {LIVE_DEMO_CITIES.map(({ city, state }) => (
            <Link
              key={city}
              href={`/providers?city=${encodeURIComponent(`${city}, ${state}`)}`}
              className="surface-card group flex items-center justify-between gap-3 p-5 transition-shadow hover:shadow-[var(--shadow-lift)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              <span className="flex items-center gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-sage text-primary">
                  <MapPin className="size-5" aria-hidden="true" />
                </span>
                <span>
                  <span className="block font-sans font-semibold text-foreground">
                    {city}, {state}
                  </span>
                  <span className="mt-0.5 block text-sm text-ink-soft">Search live map listings</span>
                </span>
              </span>
              <ArrowUpRight
                className="size-4 shrink-0 text-muted-foreground transition-colors group-hover:text-primary"
                aria-hidden="true"
              />
            </Link>
          ))}
        </div>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Map listings may be incomplete or cached; they do not confirm a facility&apos;s current hours,
          services, or appointment availability. To search near you, choose <strong>Use my location</strong>
          on the provider search page and allow browser location access.
        </p>
      </section>

      <EmergencyCallout />

      {/* Feature cards (React Bits SpotlightCard, light theme) */}
      <section aria-labelledby="how-it-helps" className="space-y-8">
        <SectionHeading
          eyebrow="What you can do"
          title="Four calm steps, no false promises"
          description="Swasthya Setu is a navigation tool. It helps you ask better questions and compare options; your clinician makes the medical decisions."
        />
        <div className="grid gap-5 sm:grid-cols-2">
          {STEPS.map((step) => (
            <SpotlightCard
              key={step.title}
              theme="light"
              className="flex h-full flex-col"
              spotlightColor="rgba(14, 107, 97, 0.16)"
            >
              <div className="flex h-full flex-col">
                <span className="flex size-11 items-center justify-center rounded-xl bg-sage text-primary">
                  <step.icon className="size-5" aria-hidden="true" />
                </span>
                <h3 className="mt-4 font-sans text-lg font-semibold text-foreground">{step.title}</h3>
                <p className="mt-1.5 flex-1 text-sm leading-relaxed text-ink-soft">{step.body}</p>
                <Link
                  href={step.href}
                  className="mt-4 inline-flex items-center gap-1.5 self-start rounded-sm text-sm font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                >
                  {step.link}
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
              </div>
            </SpotlightCard>
          ))}
        </div>
      </section>

      {/* Honesty section */}
      <section aria-labelledby="honest-by-design" className="grid gap-6 lg:grid-cols-[0.9fr_1.1fr] lg:gap-10">
        <div className="space-y-4">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">Honest by design</p>
          <h2 id="honest-by-design" className="text-2xl font-semibold sm:text-3xl">
            Built for the moment before you trust a health app.
          </h2>
          <p className="text-pretty text-base leading-relaxed text-ink-soft">
            Health tools should be clear about what they know and what they don&apos;t. That is why
            mapped provider listings show their source and freshness, unsupported details stay unknown,
            and the assistant never pretends to be available when it isn&apos;t.
          </p>
          <Link
            href="/privacy"
            className="inline-flex items-center gap-1.5 rounded-sm text-sm font-semibold text-primary underline-offset-4 hover:underline"
          >
            Read about privacy, consent and data
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="grid gap-4">
          <Callout tone="warning" title="Map listings are not clinical verification" role="note">
            <p>
              Provider locations come from OpenStreetMap contributors and may be incomplete or out of
              date. Confirm registration, services, hours and contact details directly with the facility.
            </p>
          </Callout>
          <Callout tone="info" title="Estimates, not quotations" role="note">
            <p>
              The estimator uses only current source-backed price records entered by an administrator.
              If no records are available for a service, it will not invent a range.
            </p>
          </Callout>
          <Callout tone="success" title="An AI assistant that can say “not available”" role="note">
            <p>
              AI chat only works when the server has been configured with a provider key. Without one,
              the app shows an honest unavailable state and points you to the rule-based care guide,
              which works offline from any AI. Emergency symptoms always return 108 guidance.
            </p>
          </Callout>
        </div>
      </section>

      {/* CTA band */}
      <section className="relative overflow-hidden rounded-3xl bg-[#0f2c28] px-6 py-10 text-[#e8f1ee] sm:px-10 sm:py-12">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-20 size-72 rounded-full bg-[#1c7d71]/40 blur-3xl"
        />
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl space-y-2.5">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#8fd0c4]">
              Start where you are
            </p>
            <h2 className="text-2xl font-semibold text-white sm:text-3xl">
              A clearer next step is a few minutes away.
            </h2>
            <p className="text-pretty text-sm leading-relaxed text-[#c3d8d1] sm:text-base">
              Search without an account. Create one only when you want to save providers or keep a
              private care plan.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <ButtonLink href="/providers" size="lg" className="bg-white text-[#0f2c28] hover:bg-[#e8f1ee]">
              <Search aria-hidden="true" />
              Find care
            </ButtonLink>
            <ButtonLink
              href="/login"
              variant="outline"
              size="lg"
              className="border-white/25 bg-transparent text-white hover:bg-white/10"
            >
              <Lock aria-hidden="true" />
              Demo sign in
            </ButtonLink>
          </div>
        </div>
      </section>
    </div>
  );
}
