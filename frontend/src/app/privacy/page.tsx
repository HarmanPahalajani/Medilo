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
import { getServerLocale } from "@/lib/server-locale";
import { AccountControls } from "./account-controls";

export const metadata: Metadata = {
  title: "Privacy, consent & your data",
  description:
    "What Medilo stores, how consent works, how the AI assistant and maps handle data, and how to clear your care data or delete your account.",
};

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

export default async function PrivacyPage() {
  const lang = await getServerLocale();
  const hi = lang === "hi";
  const L = (en: string, hindi: string) => (hi ? hindi : en);

  const sections = [
    { id: "what-we-store", label: L("What we store", "हम क्या सहेजते हैं") },
    { id: "consent", label: L("Consent", "सहमति") },
    { id: "cookies", label: L("Cookies & storage", "कुकीज़ व स्टोरेज") },
    { id: "ai-and-maps", label: L("AI assistant & maps", "AI सहायक व नक्शे") },
    { id: "logs", label: L("Server logs", "सर्वर लॉग") },
    { id: "your-controls", label: L("Your controls", "आपके नियंत्रण") },
    { id: "deletion", label: L("Deletion & retention", "डेटा हटाना व रखना") },
  ] as const;

  return (
    <div className="page-shell space-y-7">
      <PageHeader
        eyebrow={L("Privacy & consent", "गोपनीयता व सहमति")}
        title={L("Your data, your choice", "आपका डेटा, आपकी पसंद")}
        description={L(
          "Medilo only asks for what the private features need, keeps care data private to your account, and gives you a way to erase it. Here is exactly what happens to your information in this build.",
          "मेडिलो केवल वही जानकारी मांगता है जो निजी सुविधाओं के लिए जरूरी है, आपके इलाज के डेटा को आपके खाते तक सीमित रखता है और उसे कभी भी हटाने का विकल्प देता है।",
        )}
      />

      <Callout
        tone="warning"
        title={L("Use only the minimum information you need", "केवल आवश्यक न्यूनतम जानकारी दर्ज करें")}
      >
        <p>
          {L(
            "Medilo is a navigation and planning tool, not a clinical record system. Do not enter identity numbers, reports, passwords, or another person's health information.",
            "मेडिलो एक स्वास्थ्य मार्गदर्शन और योजना उपकरण है, क्लिनिकल रिकॉर्ड प्रणाली नहीं। पहचान संख्या, रिपोर्ट, पासवर्ड या किसी अन्य व्यक्ति की स्वास्थ्य जानकारी दर्ज न करें।",
          )}
        </p>
      </Callout>

      <div className="grid gap-6 lg:grid-cols-[15rem_minmax(0,1fr)] lg:items-start">
        <nav aria-label={L("On this page", "इस पृष्ठ पर")} className="surface-card p-4 lg:sticky lg:top-24">
          <p className="px-1 text-xs font-semibold uppercase tracking-[0.14em] text-primary">
            {L("On this page", "इस पृष्ठ पर")}
          </p>
          <ul className="mt-2.5 space-y-1">
            {sections.map((section) => (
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
          <Section
            id="what-we-store"
            icon={<Database className="size-5" aria-hidden="true" />}
            title={L("What Medilo stores", "मेडिलो क्या सहेजता है")}
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-border bg-muted/40 p-4">
                <h3 className="font-sans text-base font-semibold text-foreground">
                  {L("Account details", "खाते का विवरण")}
                </h3>
                <ul className="mt-2 list-disc space-y-1.5 pl-5">
                  <li>{L("Your name and email address.", "आपका नाम और ईमेल पता।")}</li>
                  <li>
                    {L(
                      "Your password, stored only as a salted scrypt hash — never in plain text and never shown back to you.",
                      "आपका पासवर्ड केवल सुरक्षित scrypt हैश के रूप में सहेजा जाता है — सादे टेक्स्ट में कभी नहीं।",
                    )}
                  </li>
                  <li>
                    {L(
                      "Your role (patient or administrator) and the date you gave consent.",
                      "आपकी भूमिका (रोगी या एडमिन) और सहमति देने की तारीख।",
                    )}
                  </li>
                  <li>
                    {L(
                      "Account role, consent date, and account-management flags.",
                      "खाते की भूमिका, सहमति तारीख और प्रबंधन संकेत।",
                    )}
                  </li>
                </ul>
              </div>
              <div className="rounded-xl border border-border bg-muted/40 p-4">
                <h3 className="font-sans text-base font-semibold text-foreground">
                  {L("Care data you choose to add", "वह इलाज डेटा जो आप स्वयं जोड़ते हैं")}
                </h3>
                <ul className="mt-2 list-disc space-y-1.5 pl-5">
                  <li>
                    {L(
                      "Care plans: title, optional notes and status.",
                      "इलाज योजनाएं: शीर्षक, वैकल्पिक नोट्स और स्थिति।",
                    )}
                  </li>
                  <li>
                    {L(
                      "Appointments and tests, including the optional provider, service and notes you attach.",
                      "अपॉइंटमेंट और जांच, जिनमें आपके द्वारा जोड़े गए अस्पताल, सेवा और नोट्स शामिल हैं।",
                    )}
                  </li>
                  <li>
                    {L(
                      "Planned expenses: label, amount in rupees, category, status and optional appointment link.",
                      "योजित खर्च: विवरण, रुपये में राशि, श्रेणी, स्थिति और वैकल्पिक अपॉइंटमेंट लिंक।",
                    )}
                  </li>
                  <li>
                    {L(
                      "Follow-up reminders and the providers you save.",
                      "फ़ॉलो-अप रिमाइंडर और आपके द्वारा सहेजे गए अस्पताल।",
                    )}
                  </li>
                </ul>
                <p className="mt-2.5">
                  {L(
                    "Only you can see this data while signed in to your account. Other patients cannot read it, and none of it appears on public pages.",
                    "लॉग इन रहने पर केवल आप ही यह डेटा देख सकते हैं। अन्य उपयोगकर्ता इसे नहीं पढ़ सकते और यह सार्वजनिक पृष्ठों पर नहीं दिखता।",
                  )}
                </p>
              </div>
            </div>
            <p>
              <strong className="font-semibold text-foreground">
                {L("Directory data", "निर्देशिका डेटा")}
              </strong>{" "}
              {L(
                "— public provider locations imported from OpenStreetMap and source-backed records entered by administrators — is shared and is not tied to your account. Administrator actions are recorded in the audit trail; if that account is later deleted, the audit entry is kept with the actor cleared.",
                "— OpenStreetMap से प्राप्त सार्वजनिक अस्पताल स्थान और एडमिन द्वारा दर्ज स्रोत-आधारित रिकॉर्ड — साझा होते हैं और आपके खाते से जुड़े नहीं होते। एडमिन की सभी कार्रवाइयाँ ऑडिट ट्रेल में दर्ज रहती हैं।",
              )}
            </p>
            <p>
              <strong className="font-semibold text-foreground">
                {L("Not stored:", "जो सहेजा नहीं जाता:")}
              </strong>{" "}
              {L(
                "AI assistant chat messages and guided-finder questions are not saved to the database. There is no medical-record upload, no payment processing and no advertising or analytics tracker in this app.",
                "AI सहायक चैट संदेश और मार्गदर्शक प्रश्न डेटाबेस में सहेजे नहीं जाते। इस ऐप में कोई मेडिकल-रिकॉर्ड अपलोड, भुगतान प्रोसेसिंग या विज्ञापन/एनालिटिक्स ट्रैकर नहीं है।",
              )}
            </p>
          </Section>

          <Section
            id="consent"
            icon={<UserCheck className="size-5" aria-hidden="true" />}
            title={L("Consent comes first", "सहमति सबसे पहले")}
          >
            <p>
              {L(
                "You can search providers, compare available prices and use the guided care finder without an account. Search locations and public provider records are not added to your personal care plan.",
                "आप बिना खाता बनाए अस्पताल खोज सकते हैं, उपलब्ध कीमतों की तुलना कर सकते हैं और मार्गदर्शक सेवा का उपयोग कर सकते हैं। खोजे गए स्थान आपकी निजी इलाज योजना में नहीं जुड़ते।",
              )}
            </p>
            <p>
              {L(
                "Creating an account requires you to tick an explicit consent box on the registration form. That consent covers storing your account details and the care-plan information you choose to enter so the private features can work. The date of consent is saved with your account.",
                "खाता बनाते समय पंजीकरण फॉर्म पर स्पष्ट सहमति बॉक्स चुनना आवश्यक है। यह सहमति केवल आपके खाते का विवरण और आपके द्वारा दर्ज की गई इलाज-योजना जानकारी सहेजने के लिए है।",
              )}
            </p>
            <p>
              {L(
                "You can withdraw consent at any time with the controls below: clearing your care data erases everything you added, and deleting your account removes the account and its data together.",
                "आप नीचे दिए गए विकल्पों से कभी भी सहमति वापस ले सकते हैं: इलाज डेटा साफ़ करने से जोड़ा गया डेटा मिट जाता है, और खाता हटाने से खाता व डेटा दोनों हट जाते हैं।",
              )}
            </p>
          </Section>

          <Section
            id="cookies"
            icon={<Cookie className="size-5" aria-hidden="true" />}
            title={L("Cookies and browser storage", "कुकीज़ और ब्राउज़र स्टोरेज")}
          >
            <ul className="list-disc space-y-1.5 pl-5">
              <li>
                <strong className="font-semibold text-foreground">
                  {L("One sign-in cookie.", "एक साइन-इन कुकी।")}
                </strong>{" "}
                {hi ? (
                  <>
                    साइन इन या पंजीकरण करने पर API एक कुकी{" "}
                    <code className="rounded bg-muted px-1.5 py-0.5 text-xs">medilo_session</code>{" "}
                    सेट करता है। यह <code className="rounded bg-muted px-1.5 py-0.5 text-xs">HttpOnly</code>{" "}
                    और <code className="rounded bg-muted px-1.5 py-0.5 text-xs">SameSite=Lax</code> होती है,
                    HTTPS पर <code className="rounded bg-muted px-1.5 py-0.5 text-xs">Secure</code> के साथ चलती है,
                    और इसमें केवल साइन किया गया सत्र टोकन होता है, आपका इलाज डेटा नहीं।
                  </>
                ) : (
                  <>
                    When you sign in or register, the API sets a single cookie called{" "}
                    <code className="rounded bg-muted px-1.5 py-0.5 text-xs">medilo_session</code>. It is{" "}
                    <code className="rounded bg-muted px-1.5 py-0.5 text-xs">HttpOnly</code> (not readable by page
                    scripts), <code className="rounded bg-muted px-1.5 py-0.5 text-xs">SameSite=Lax</code>, marked{" "}
                    <code className="rounded bg-muted px-1.5 py-0.5 text-xs">Secure</code> when the site is served
                    over HTTPS in production, and expires on its own or when you sign out or delete your account. It
                    holds a signed session token, not your care data.
                  </>
                )}
              </li>
              <li>
                <strong className="font-semibold text-foreground">
                  {L("Language preference.", "भाषा वरीयता।")}
                </strong>{" "}
                {hi ? (
                  <>
                    आपकी चुनी हुई भाषा (अंग्रेज़ी या हिंदी) को याद रखने के लिए ब्राउज़र में{" "}
                    <code className="rounded bg-muted px-1.5 py-0.5 text-xs">medilo_lang</code> कुकी और{" "}
                    <code className="rounded bg-muted px-1.5 py-0.5 text-xs">localStorage</code> मान सहेजा जाता है।
                    इसमें कोई व्यक्तिगत या स्वास्थ्य जानकारी नहीं होती।
                  </>
                ) : (
                  <>
                    Your selected language (English or Hindi) is stored in a{" "}
                    <code className="rounded bg-muted px-1.5 py-0.5 text-xs">medilo_lang</code> cookie and{" "}
                    <code className="rounded bg-muted px-1.5 py-0.5 text-xs">localStorage</code> so pages stay in
                    sync. No advertising, analytics, or social-media trackers are used.
                  </>
                )}
              </li>
              <li>
                <strong className="font-semibold text-foreground">
                  {L("No health details in URLs.", "URL में स्वास्थ्य जानकारी नहीं।")}
                </strong>{" "}
                {L(
                  "Your messages, care-plan notes and precise location are not placed in page URLs. If you choose Use my location, coordinates are sent in the request body to this API and OpenStreetMap for that search; they are not saved to your account or database.",
                  "आपके संदेश, इलाज-योजना नोट्स और सटीक स्थान URL में नहीं रखे जाते। 'मेरा स्थान उपयोग करें' चुनने पर निर्देशांक केवल उस खोज के लिए भेजे जाते हैं और आपके खाते में सहेजे नहीं जाते।",
                )}
              </li>
            </ul>
          </Section>

          <Section
            id="ai-and-maps"
            icon={<BrainCircuit className="size-5" aria-hidden="true" />}
            title={L("AI assistant, maps and outside services", "AI सहायक, नक्शे और बाहरी सेवाएं")}
          >
            <div className="space-y-3">
              <div className="rounded-xl border border-border bg-muted/40 p-4">
                <h3 className="font-sans text-base font-semibold text-foreground">
                  {L("AI assistant", "AI सहायक")}
                </h3>
                <p className="mt-1.5">
                  {L(
                    "When you send a message, it goes to this app's own API, which adds a short system prompt and can pass the recent conversation (up to 12 messages, the limit in the chat screen) to the OpenAI-compatible AI provider configured by the site operator. Medilo does not store the conversation, but the configured provider processes it under its own terms and privacy policy. Please do not type names, contact details or real medical history into the chat.",
                    "जब आप संदेश भेजते हैं, तो वह इस ऐप के API पर जाता है और हाल की बातचीत (अधिकतम 12 संदेश) साइट संचालक द्वारा कॉन्फ़िगर किए गए AI प्रदाता को भेजी जा सकती है। मेडिलो बातचीत सहेजता नहीं है। कृपया चैट में नाम, फोन नंबर या वास्तविक मेडिकल इतिहास न लिखें।",
                  )}
                </p>
                <p className="mt-2">
                  {L(
                    "If no AI provider is configured, the assistant says so plainly and does not simulate an answer. Messages that look like a medical emergency are answered with fixed emergency guidance (call 108) without being sent to any AI provider. The guided care finder is rule-based and runs entirely on this app's server.",
                    "यदि AI प्रदाता कॉन्फ़िगर नहीं है, तो सहायक यह स्पष्ट बताता है। आपातकालीन लक्षणों वाले संदेशों का जवाब सीधे 108 कॉल करने के निर्देश के साथ दिया जाता है।",
                  )}
                </p>
              </div>
              <div className="rounded-xl border border-border bg-muted/40 p-4">
                <h3 className="font-sans text-base font-semibold text-foreground">
                  {L("Maps", "नक्शे")}
                </h3>
                <p className="mt-1.5">
                  {hi ? (
                    <>
                      अस्पताल पृष्ठों पर नक्शे{" "}
                      <code className="rounded bg-muted px-1.5 py-0.5 text-xs">openstreetmap.org</code> से लोड होते हैं।
                      नक्शा लोड होने पर OpenStreetMap को सामान्य वेबसाइट की तरह आपका IP पता और ब्राउज़र जानकारी मिलती है।
                      दिशा-निर्देश (Directions) लिंक नई टैब में खुलते हैं।
                    </>
                  ) : (
                    <>
                      Provider detail pages show a map using an OpenStreetMap embed loaded from{" "}
                      <code className="rounded bg-muted px-1.5 py-0.5 text-xs">openstreetmap.org</code>. When that
                      frame loads, OpenStreetMap receives your IP address and basic browser information as any website
                      would. No API key or tracking script is involved, and the map is centred on the provider&apos;s
                      published coordinates. &ldquo;Directions&rdquo; links open OpenStreetMap or Google Maps in a new
                      tab under that service&apos;s own privacy policy.
                    </>
                  )}
                </p>
                <p className="mt-2">
                  {hi ? (
                    <>
                      अस्पताल खोज इस API के माध्यम से OpenStreetMap की Nominatim और Overpass सेवाओं को भेजी जाती है। अधिक
                      जानकारी के लिए{" "}
                      <a
                        href="https://operations.osmfoundation.org/policies/nominatim/"
                        target="_blank"
                        rel="noreferrer"
                        className="font-semibold underline underline-offset-2"
                      >
                        Nominatim उपयोग नीति
                      </a>{" "}
                      और OpenStreetMap की गोपनीयता नीति देखें।
                    </>
                  ) : (
                    <>
                      Provider searches are proxied through this API to OpenStreetMap&apos;s Nominatim and Overpass
                      services. City searches send the city text; location searches send the coordinates only after
                      you grant browser permission. See the{" "}
                      <a
                        href="https://operations.osmfoundation.org/policies/nominatim/"
                        target="_blank"
                        rel="noreferrer"
                        className="font-semibold underline underline-offset-2"
                      >
                        Nominatim usage policy
                      </a>{" "}
                      and OpenStreetMap&apos;s privacy policy for their handling of requests.
                    </>
                  )}
                </p>
              </div>
              <div className="rounded-xl border border-border bg-muted/40 p-4">
                <h3 className="font-sans text-base font-semibold text-foreground">
                  {L("Everything else stays here", "बाकी सब यहीं रहता है")}
                </h3>
                <p className="mt-1.5">
                  {L(
                    "Fonts are served from your own device's system font stack rather than a font CDN, and the app loads no third-party analytics or advertising scripts. API keys for the AI provider stay on the server and are never sent to your browser.",
                    "ऐप कोई बाहरी विज्ञापन या एनालिटिक्स स्क्रिप्ट लोड नहीं करता। AI प्रदाता की API कुंजियाँ केवल सर्वर पर रहती हैं और आपके ब्राउज़र में कभी नहीं भेजी जातीं।",
                  )}
                </p>
              </div>
            </div>
          </Section>

          <Section
            id="logs"
            icon={<ScrollText className="size-5" aria-hidden="true" />}
            title={L("Server logs", "सर्वर लॉग")}
          >
            <p>
              {L(
                "The API writes a request log line for each call containing only the HTTP method, the path (query strings are stripped), the response status, a request identifier and timing. Request bodies, passwords, cookies, authorization headers, chat messages and care-plan contents are never logged. Provider search, assistant and auth endpoints are rate-limited to discourage abuse.",
                "API प्रत्येक अनुरोध के लिए केवल HTTP विधि, पथ (क्वेरी के बिना), स्थिति कोड, अनुरोध आईडी और समय लॉग करता है। पासवर्ड, कुकीज़, चैट संदेश और इलाज-योजना की सामग्री कभी लॉग नहीं होती।",
              )}
            </p>
          </Section>

          <div className="scroll-mt-28" id="your-controls">
            <div className="mb-3 flex items-center gap-2.5">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-sage text-primary">
                <FileLock2 className="size-5" aria-hidden="true" />
              </span>
              <h2 className="font-sans text-2xl font-semibold">{L("Your controls", "आपके नियंत्रण")}</h2>
            </div>
            <AccountControls />
          </div>

          <Section
            id="deletion"
            icon={<LogOut className="size-5" aria-hidden="true" />}
            title={L("Deletion and retention", "डेटा हटाना और रखना")}
          >
            <ul className="list-disc space-y-1.5 pl-5">
              <li>
                <strong className="font-semibold text-foreground">
                  {L("Clearing care data", "इलाज डेटा साफ़ करना")}
                </strong>{" "}
                {L(
                  "immediately and permanently deletes all of your care plans with their appointments, expenses and reminders, and all of your saved providers. Your account, name, email and consent record remain.",
                  "आपकी सभी इलाज योजनाएं, अपॉइंटमेंट, खर्च, रिमाइंडर और सहेजे गए अस्पताल तुरंत व स्थायी रूप से हटा देता है। आपका खाता, नाम और ईमेल सुरक्षित रहते हैं।",
                )}
              </li>
              <li>
                <strong className="font-semibold text-foreground">
                  {L("Deleting your account", "खाता हटाना")}
                </strong>{" "}
                {L(
                  "first verifies your password and then removes your account, which also removes your care plans, appointments, expenses, reminders and saved providers. Your sign-in session ends immediately.",
                  "पहले आपका पासवर्ड जांचता है और फिर आपका खाता तथा उससे जुड़ा सारा इलाज डेटा और सहेजे अस्पताल हटा देता है।",
                )}
              </li>
              <li>
                <strong className="font-semibold text-foreground">
                  {L("System-managed accounts.", "सिस्टम-प्रबंधित खाते।")}
                </strong>{" "}
                {L(
                  "Some legacy system-managed accounts cannot be deleted through self-service. Accounts created by users can be deleted from this page after password confirmation.",
                  "कुछ सिस्टम-प्रबंधित खाते स्वयं नहीं हटाए जा सकते। उपयोगकर्ताओं द्वारा बनाए गए खाते पासवर्ड पुष्टि के बाद यहाँ से हटाए जा सकते हैं।",
                )}
              </li>
              <li>
                <strong className="font-semibold text-foreground">
                  {L("Database and retention.", "डेटाबेस और संग्रहण।")}
                </strong>{" "}
                {L(
                  "Hosted deployments store account and care-plan records in managed Cloud SQL for PostgreSQL; local development uses an embedded PostgreSQL-compatible database. You can clear your care data or delete a self-registered account at any time using the controls above.",
                  "होस्ट की गई वेबसाइट पर डेटा सुरक्षित PostgreSQL डेटाबेस में रखा जाता है। आप ऊपर दिए गए विकल्पों से कभी भी अपना डेटा साफ़ या खाता हटा सकते हैं।",
                )}
              </li>
            </ul>
            <div className="flex items-start gap-2.5 rounded-xl border border-border bg-sage/70 p-4">
              <ShieldCheck className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
              <p>
                <strong className="font-semibold text-foreground">
                  {L("This is not a medical service.", "यह चिकित्सा सेवा नहीं है।")}
                </strong>{" "}
                {L(
                  "Medilo offers navigation help, source-backed prices where available, and planning tools only. For any medical emergency in India, call 108 or go to the nearest hospital emergency department.",
                  "मेडिलो केवल मार्गदर्शन, उपलब्ध स्रोत-आधारित दरें और योजना उपकरण प्रदान करता है। भारत में किसी भी आपात स्थिति में 108 पर कॉल करें या नजदीकी आपातकालीन विभाग जाएं।",
                )}
              </p>
            </div>
          </Section>

          <p className="flex items-center gap-2 px-1 text-xs text-muted-foreground">
            <MapPinned className="size-3.5" aria-hidden="true" />
            {L(
              "Map embeds on provider pages are provided by OpenStreetMap contributors.",
              "अस्पताल पृष्ठों पर नक्शे OpenStreetMap योगदानकर्ताओं द्वारा प्रदान किए जाते हैं।",
            )}
          </p>
        </div>
      </div>
    </div>
  );
}
