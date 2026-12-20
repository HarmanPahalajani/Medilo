import type { Metadata } from "next";
import type { ReactNode } from "react";
import {
  BrainCircuit,
  Cookie,
  Database,
  FileLock2,
  LogOut,
  MapPinned,
  ScrollText,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { Callout } from "@/components/ui/callout";
import { PageHeader } from "@/components/ui/primitives";
import { AccountControls } from "./account-controls";

export const metadata: Metadata = {
  title: "Privacy, consent & your data",
  description:
    "What Swasthya Setu stores, how consent works, how the AI assistant and maps handle data, and how to clear your care data or delete your account.",
};

const SECTIONS = [
  { id: "what-we-store", label: "What we store" },
  { id: "consent", label: "Consent" },
  { id: "cookies", label: "Cookies & storage" },
  { id: "ai-and-maps", label: "AI assistant & maps" },
  { id: "logs", label: "Server logs" },
  { id: "your-controls", label: "Your controls" },
  { id: "deletion", label: "Deletion & retention" },
] as const;

function Section({
  id,
  icon,
  title,
  children,
}: {
  id: string;
  icon: ReactNode;
  title: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className="surface-card scroll-mt-28 space-y-4 p-5 sm:p-6" aria-labelledby={`${id}-heading`}>
      <div className="flex items-center gap-2.5">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-sage text-primary">
          {icon}
        </span>
        <h2 id={`${id}-heading`} className="font-sans text-xl font-semibold">
          {title}
        </h2>
      </div>
      <div className="space-y-3 text-sm leading-relaxed text-ink-soft sm:text-[0.9375rem]">{children}</div>
    </section>
  );
}

export default function PrivacyPage() {
  return (
    <div className="page-shell space-y-7">
      <PageHeader
        eyebrow="Privacy & consent"
        title="Your data, your choice"
        description="Swasthya Setu only asks for what the private features need, keeps care data private to your account, and gives you a way to erase it. Here is exactly what happens to your information in this build."
      />

      <Callout tone="warning" title="Use only the minimum information you need">
        <p>
          Swasthya Setu is a navigation and planning tool, not a clinical record system. Do not enter
          identity numbers, reports, passwords, or another person&apos;s health information.
        </p>
      </Callout>

      <div className="grid gap-6 lg:grid-cols-[15rem_minmax(0,1fr)] lg:items-start">
        <nav aria-label="On this page" className="surface-card p-4 lg:sticky lg:top-24">
          <p className="px-1 text-xs font-semibold uppercase tracking-[0.14em] text-primary">On this page</p>
          <ul className="mt-2.5 space-y-1">
            {SECTIONS.map((section) => (
              <li key={section.id}>
                <a
                  href={`#${section.id}`}
                  className="block rounded-lg px-2.5 py-2 text-sm font-medium text-ink-soft transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {section.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="min-w-0 space-y-5">
          <Section id="what-we-store" icon={<Database className="size-5" aria-hidden="true" />} title="What Swasthya Setu stores">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-border bg-muted/40 p-4">
                <h3 className="font-sans text-base font-semibold text-foreground">Account details</h3>
                <ul className="mt-2 list-disc space-y-1.5 pl-5">
                  <li>Your name and email address.</li>
                  <li>
                    Your password, stored only as a salted scrypt hash — never in plain text and never shown
                    back to you.
                  </li>
                  <li>Your role (patient or administrator) and the date you gave consent.</li>
                  <li>Account role, consent date, and account-management flags.</li>
                </ul>
              </div>
              <div className="rounded-xl border border-border bg-muted/40 p-4">
                <h3 className="font-sans text-base font-semibold text-foreground">Care data you choose to add</h3>
                <ul className="mt-2 list-disc space-y-1.5 pl-5">
                  <li>Care plans: title, optional notes and status.</li>
                  <li>Appointments and tests, including the optional provider, service and notes you attach.</li>
                  <li>Planned expenses: label, amount in rupees, category, status and optional appointment link.</li>
                  <li>Follow-up reminders and the providers you save.</li>
                </ul>
                <p className="mt-2.5">
                  Only you can see this data while signed in to your account. Other patients cannot read it, and
                  none of it appears on public pages.
                </p>
              </div>
            </div>
            <p>
              <strong className="font-semibold text-foreground">Directory data</strong> — public provider
              locations imported from OpenStreetMap and source-backed records entered by administrators — is
              shared and is not tied to your account. Administrator actions are recorded in the audit trail;
              if that account is later deleted, the audit entry is kept with the actor cleared.
            </p>
            <p>
              <strong className="font-semibold text-foreground">Not stored:</strong> AI assistant chat messages
              and guided-finder questions are not saved to the database. There is no medical-record upload, no
              payment processing and no advertising or analytics tracker in this app.
            </p>
          </Section>

          <Section id="consent" icon={<UserCheck className="size-5" aria-hidden="true" />} title="Consent comes first">
            <p>
              You can search providers, compare available prices and use the guided care finder without an
              account. Search locations and public provider records are not added to your personal care plan.
            </p>
            <p>
              Creating an account requires you to tick an explicit consent box on the registration form. That
              consent covers storing your account details and the care-plan information you choose to enter so
              the private features can work. The date of consent is saved with your account.
            </p>
            <p>
              You can withdraw consent at any time with the controls below: clearing your care data erases
              everything you added, and deleting your account removes the account and its data together.
            </p>
          </Section>

          <Section id="cookies" icon={<Cookie className="size-5" aria-hidden="true" />} title="Cookies and browser storage">
            <ul className="list-disc space-y-1.5 pl-5">
              <li>
                <strong className="font-semibold text-foreground">One sign-in cookie.</strong> When you sign in or
                register, the API sets a single cookie called <code className="rounded bg-muted px-1.5 py-0.5 text-xs">swasthya_session</code>.
                It is <code className="rounded bg-muted px-1.5 py-0.5 text-xs">HttpOnly</code> (not readable by
                page scripts), <code className="rounded bg-muted px-1.5 py-0.5 text-xs">SameSite=Lax</code>,
                marked <code className="rounded bg-muted px-1.5 py-0.5 text-xs">Secure</code> when the site is
                served over HTTPS in production, and expires on its own or when you sign out or delete your
                account. It holds a signed session token, not your care data.
              </li>
              <li>
                <strong className="font-semibold text-foreground">No tracking.</strong> There are no advertising,
                analytics or social-media cookies or pixels, and the app does not use{" "}
                <code className="rounded bg-muted px-1.5 py-0.5 text-xs">localStorage</code> or{" "}
                <code className="rounded bg-muted px-1.5 py-0.5 text-xs">sessionStorage</code> to keep your
                information.
              </li>
              <li>
                <strong className="font-semibold text-foreground">No health details in URLs.</strong> Your
                messages, care-plan notes and precise location are not placed in page URLs. If you choose
                <em> Use my location</em>, coordinates are sent in the request body to this API and
                OpenStreetMap for that search; they are not saved to your account or database.
              </li>
            </ul>
          </Section>

          <Section id="ai-and-maps" icon={<BrainCircuit className="size-5" aria-hidden="true" />} title="AI assistant, maps and outside services">
            <div className="space-y-3">
              <div className="rounded-xl border border-border bg-muted/40 p-4">
                <h3 className="font-sans text-base font-semibold text-foreground">AI assistant</h3>
                <p className="mt-1.5">
                  When you send a message, it goes to this app&apos;s own API, which adds a short system prompt
                  and can pass the recent conversation (up to 12 messages, the limit in the chat screen) to the
                  OpenAI-compatible AI provider configured by the site operator. Swasthya Setu does not store
                  the conversation, but the configured provider processes it under its own terms and privacy
                  policy. Please do not type names, contact details or real medical history into the chat.
                </p>
                <p className="mt-2">
                  If no AI provider is configured, the assistant says so plainly and does not simulate an
                  answer. Messages that look like a medical emergency are answered with fixed emergency
                  guidance (call 108) without being sent to any AI provider. The guided care finder is
                  rule-based and runs entirely on this app&apos;s server.
                </p>
              </div>
              <div className="rounded-xl border border-border bg-muted/40 p-4">
                <h3 className="font-sans text-base font-semibold text-foreground">Maps</h3>
                <p className="mt-1.5">
                  Provider detail pages show a map using an OpenStreetMap embed loaded from{" "}
                  <code className="rounded bg-muted px-1.5 py-0.5 text-xs">openstreetmap.org</code>. When that
                  frame loads, OpenStreetMap receives your IP address and basic browser information as any
                  website would. No API key or tracking script is involved, and the map is centred on the
                  provider&apos;s published coordinates. &ldquo;Directions&rdquo; links open OpenStreetMap or
                  Google Maps in a new tab under that service&apos;s own privacy policy.
                </p>
                <p className="mt-2">
                  Provider searches are proxied through this API to OpenStreetMap&apos;s Nominatim and
                  Overpass services. City searches send the city text; location searches send the
                  coordinates only after you grant browser permission. See the{" "}
                  <a
                    href="https://operations.osmfoundation.org/policies/nominatim/"
                    target="_blank"
                    rel="noreferrer"
                    className="font-semibold underline underline-offset-2"
                  >
                    Nominatim usage policy
                  </a>{" "}
                  and OpenStreetMap&apos;s privacy policy for their handling of requests.
                </p>
              </div>
              <div className="rounded-xl border border-border bg-muted/40 p-4">
                <h3 className="font-sans text-base font-semibold text-foreground">Everything else stays here</h3>
                <p className="mt-1.5">
                  Fonts are served from your own device&apos;s system font stack rather than a font CDN, and the
                  app loads no third-party analytics or advertising scripts. API keys for the AI provider stay
                  on the server and are never sent to your browser.
                </p>
              </div>
            </div>
          </Section>

          <Section id="logs" icon={<ScrollText className="size-5" aria-hidden="true" />} title="Server logs">
            <p>
              The API writes a request log line for each call containing only the HTTP method, the path (query
              strings are stripped), the response status, a request identifier and timing. Request bodies,
              passwords, cookies, authorization headers, chat messages and care-plan contents are never
              logged. Provider search, assistant and auth endpoints are rate-limited to discourage abuse.
            </p>
          </Section>

          <div className="scroll-mt-28" id="your-controls">
            <div className="mb-3 flex items-center gap-2.5">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-sage text-primary">
                <FileLock2 className="size-5" aria-hidden="true" />
              </span>
              <h2 className="font-sans text-2xl font-semibold">Your controls</h2>
            </div>
            <AccountControls />
          </div>

          <Section id="deletion" icon={<LogOut className="size-5" aria-hidden="true" />} title="Deletion and retention">
            <ul className="list-disc space-y-1.5 pl-5">
              <li>
                <strong className="font-semibold text-foreground">Clearing care data</strong> immediately and
                permanently deletes all of your care plans with their appointments, expenses and reminders, and
                all of your saved providers. Your account, name, email and consent record remain.
              </li>
              <li>
                <strong className="font-semibold text-foreground">Deleting your account</strong> first verifies
                your password and then removes your account, which also removes your care plans, appointments,
                expenses, reminders and saved providers. Your sign-in session ends immediately.
              </li>
              <li>
                <strong className="font-semibold text-foreground">System-managed accounts.</strong> Some
                legacy system-managed accounts cannot be deleted through self-service. Accounts created by
                users can be deleted from this page after password confirmation.
              </li>
              <li>
                <strong className="font-semibold text-foreground">Database and retention.</strong> This
                installation stores data in a persistent local PostgreSQL-compatible database. It does not
                upload care plans to a hosted database; deployments should configure managed PostgreSQL and
                backups before serving real users.
              </li>
            </ul>
            <div className="flex items-start gap-2.5 rounded-xl border border-border bg-sage/70 p-4">
              <ShieldCheck className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
              <p>
                <strong className="font-semibold text-foreground">This is not a medical service.</strong>{" "}
                Swasthya Setu offers navigation help, source-backed prices where available, and planning tools only. For
                any medical emergency in India, call 108 or go to the nearest hospital emergency department.
              </p>
            </div>
          </Section>

          <p className="flex items-center gap-2 px-1 text-xs text-muted-foreground">
            <MapPinned className="size-3.5" aria-hidden="true" />
            Map embeds on provider pages are provided by OpenStreetMap contributors.
          </p>
        </div>
      </div>
    </div>
  );
}
