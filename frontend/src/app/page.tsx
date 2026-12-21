import {
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  Calculator,
  ClipboardList,
  FileCheck2,
  Languages,
  Lock,
  MapPin,
  MessageCircleHeart,
  Search,
  Stethoscope,
} from "lucide-react";
import Link from "next/link";
import { HomeHeroCopy } from "@/components/home-hero";
import { Medilo3DMoment } from "@/components/medilo-3d-moment";
import { ButtonLink } from "@/components/ui/button";
import { Callout, EmergencyCallout } from "@/components/ui/callout";
import { SectionHeading } from "@/components/ui/primitives";
import { localizeCity, localizeState } from "@/lib/localize-data";
import { getServerLocale } from "@/lib/server-locale";

const LIVE_DEMO_CITIES = [
  { city: "Jaipur", state: "Rajasthan" },
  { city: "Lucknow", state: "Uttar Pradesh" },
  { city: "Indore", state: "Madhya Pradesh" },
];

export default async function LandingPage() {
  const lang = await getServerLocale();
  const hi = lang === "hi";

  const steps = [
    {
      icon: Search,
      title: hi ? "सही अस्पताल और क्लिनिक खोजें" : "Find care that fits",
      body: hi
        ? "OpenStreetMap के सामुदायिक डेटा की मदद से अपने शहर या वर्तमान स्थान के पास अस्पताल, क्लिनिक और जांच केंद्र खोजें।"
        : "Search hospitals, clinics and diagnostics near a city or your location using community-mapped OpenStreetMap data.",
      href: "/providers",
      link: hi ? "अस्पताल खोजें" : "Search providers",
    },
    {
      icon: Calculator,
      title: hi ? "स्रोत-आधारित दरों का उपयोग करें" : "Use source-backed prices",
      body: hi
        ? "केवल नामित सरकारी या सत्यापित स्रोत वाली दरें ही दिखाई जाती हैं। यदि किसी सेवा की दर उपलब्ध नहीं है, तो हम अनुमान नहीं लगाते।"
        : "Only prices entered with a named source are used. If current provider prices are unavailable, the estimator says so instead of guessing.",
      href: "/estimator",
      link: hi ? "खर्च अनुमान खोलें" : "Open the cost estimator",
    },
    {
      icon: MessageCircleHeart,
      title: hi ? "अपनी भाषा में सुरक्षित सवाल पूछें" : "Ask safely, in your language",
      body: hi
        ? "नियम-आधारित देखभाल गाइड बिना AI कुंजी के भी काम करता है। यदि AI उपलब्ध हो, तो उत्तर स्पष्ट रूप से चिह्नित किए जाते हैं।"
        : "A guided specialty finder works with no AI key. If an AI provider is configured, answers are labelled; if it isn't, we say so instead of inventing a reply.",
      href: "/assistant",
      link: hi ? "देखभाल गाइड खोलें" : "Talk to the assistant",
    },
    {
      icon: ClipboardList,
      title: hi ? "एक निजी इलाज योजना बनाएं" : "Leave with a private plan",
      body: hi
        ? "अस्पताल, अपॉइंटमेंट, संभावित खर्चे और फ़ॉलो-अप रिमाइंडर एक जगह सुरक्षित रखें। यह योजना केवल आपके खाते को दिखती है।"
        : "Save providers, appointments, planned expenses and follow-up reminders in one place. Your care plan is visible only to your account.",
      href: "/care-plan",
      link: hi ? "मेरी इलाज योजना देखें" : "See your care plan",
    },
  ];

  const journey = [
    {
      icon: Search,
      title: hi ? "उपयुक्त अस्पताल खोजें" : "Find a provider",
      body: hi
        ? "अपने शहर या लोकेशन के पास मैप पर दर्ज सुविधाएं देखें; सीधे अस्पताल से जानकारी की पुष्टि करें।"
        : "Search real mapped facilities around a city or your location; confirm details directly with each provider.",
    },
    {
      icon: Calculator,
      title: hi ? "संभावित खर्च समझें" : "Understand the cost",
      body: hi
        ? "केवल स्रोत-आधारित सरकारी या दर्ज दरें ही दिखाई जाती हैं। कोई मनगढ़ंत शुल्क नहीं।"
        : "See price data only when a source-backed record is available. No invented tariffs or availability.",
    },
    {
      icon: Bookmark,
      title: hi ? "तैयारी करें और आगे बढ़ें" : "Prepare and follow through",
      body: hi
        ? "पसंदीदा अस्पताल सहेजें, पूछने वाले सवाल लिखें, खर्च की योजना बनाएं और रिमाइंडर सेट करें।"
        : "Save your shortlist, note questions to ask, plan expenses and set reminders.",
    },
  ];

  return (
    <div className="page-shell space-y-16 sm:space-y-20">
      {/* Hero */}
      <section className="grid items-center gap-10 lg:grid-cols-[1.08fr_0.92fr] lg:gap-14">
        <HomeHeroCopy />

        {/* Right: calm care journey (zero blur blobs) */}
        <div className="surface-card space-y-5 p-6 sm:p-7">
          <Medilo3DMoment variant="hero" />
          <div className="space-y-1">
            <p className="text-sm font-semibold text-primary">
              {hi ? "इलाज का एक शांत रास्ता" : "A calmer way through care"}
            </p>
            <h2 className="text-2xl font-semibold">
              {hi ? "चिंता से अगले सही कदम तक" : "From worry to a next step"}
            </h2>
          </div>

          <ol className="mt-6 space-y-5">
            {journey.map((item, index) => (
              <li key={item.title} className="flex gap-4">
                <div className="flex flex-col items-center">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary">
                    <item.icon className="size-5" strokeWidth={1.75} aria-hidden="true" />
                  </span>
                  {index < journey.length - 1 ? (
                    <span className="mt-1.5 h-full w-px flex-1 bg-border" aria-hidden="true" />
                  ) : null}
                </div>
                <div className="pb-1">
                  <p className="text-xs font-semibold text-muted-foreground">
                    {hi ? `चरण ${index + 1}` : `Step ${index + 1}`}
                  </p>
                  <h3 className="text-base font-semibold text-foreground">{item.title}</h3>
                  <p className="mt-0.5 text-sm leading-relaxed text-ink-soft">{item.body}</p>
                </div>
              </li>
            ))}
          </ol>

          <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl bg-muted px-4 py-3 text-sm text-ink-soft">
            <span className="inline-flex items-center gap-1.5">
              <Stethoscope className="size-4 text-primary" aria-hidden="true" />
              <strong className="font-semibold text-foreground">{hi ? "लाइव" : "Live"}</strong>{" "}
              {hi ? "लोकेशन खोज" : "location search"}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <FileCheck2 className="size-4 text-primary" aria-hidden="true" />
              <strong className="font-semibold text-foreground">{hi ? "स्रोत" : "Source"}</strong>{" "}
              {hi ? "लिंक उपलब्ध" : "links shown"}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Languages className="size-4 text-primary" aria-hidden="true" />
              <strong className="font-semibold text-foreground">{hi ? "कोई" : "No"}</strong>{" "}
              {hi ? "फर्जी सूची नहीं" : "fabricated listings"}
            </span>
          </div>
        </div>
      </section>

      <section aria-labelledby="live-location-demos" className="space-y-5">
        <div className="max-w-2xl space-y-2">
          <p className="text-sm font-semibold text-primary">
            {hi ? "लाइव निर्देशिका देखें" : "Explore the live directory"}
          </p>
          <h2 id="live-location-demos" className="text-2xl font-semibold sm:text-3xl">
            {hi ? "अपने शहर में खोज शुरू करें" : "Try a real location search"}
          </h2>
          <p className="text-pretty text-base text-ink-soft">
            {hi
              ? "OpenStreetMap से मैप की गई स्वास्थ्य सुविधाएं देखने के लिए शहर चुनें। यात्रा से पहले पता और शुल्क फ़ोन पर जांच लें।"
              : "Choose a city to fetch mapped healthcare listings from OpenStreetMap. Locations come from OpenStreetMap — confirm exact address and fees by phone before travelling."}
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          {LIVE_DEMO_CITIES.map(({ city, state }) => (
            <Link
              key={city}
              href={`/providers?city=${encodeURIComponent(`${city}, ${state}`)}`}
              className="surface-card group flex min-h-16 items-center justify-between gap-3 p-5 hover:border-primary/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="flex items-center gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary">
                  <MapPin className="size-5" strokeWidth={1.75} aria-hidden="true" />
                </span>
                <span>
                  <span className="block font-semibold text-foreground">
                    {localizeCity(city, lang)}, {localizeState(state, lang)}
                  </span>
                  <span className="mt-0.5 block text-sm text-ink-soft">
                    {hi ? "लाइव मैप सूचियां देखें" : "Search live map listings"}
                  </span>
                </span>
              </span>
              <ArrowUpRight
                className="size-4 shrink-0 text-muted-foreground transition-colors group-hover:text-primary"
                aria-hidden="true"
              />
            </Link>
          ))}
        </div>
      </section>

      <EmergencyCallout />

      {/* Feature cards (calm hairline surfaces) */}
      <section aria-labelledby="how-it-helps" className="space-y-8">
        <SectionHeading
          eyebrow={hi ? "आप क्या कर सकते हैं" : "What you can do"}
          title={hi ? "चार सरल कदम, कोई झूठे वादे नहीं" : "Four calm steps, no false promises"}
          description={
            hi
              ? "Medilo एक मार्गदर्शन उपकरण है। यह आपको सही सवाल पूछने और विकल्पों की तुलना करने में मदद करता है; चिकित्सा निर्णय आपके डॉक्टर लेते हैं।"
              : "Medilo is a navigation tool. It helps you ask better questions and compare options; your clinician makes the medical decisions."
          }
        />
        <div className="grid gap-5 sm:grid-cols-2">
          {steps.map((step) => (
            <div key={step.title} className="surface-card flex h-full flex-col p-6">
              <div className="flex items-center gap-3">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary">
                  <step.icon className="size-5" strokeWidth={1.75} aria-hidden="true" />
                </span>
                <h3 className="text-lg font-semibold text-foreground">{step.title}</h3>
              </div>
              <p className="mt-3 flex-1 text-base leading-relaxed text-ink-soft">{step.body}</p>
              <Link
                href={step.href}
                className="mt-4 inline-flex min-h-11 items-center gap-1.5 self-start text-sm font-semibold text-primary underline-offset-4 hover:underline"
              >
                {step.link}
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </div>
          ))}
        </div>
      </section>

      {/* Honesty section */}
      <section aria-labelledby="honest-by-design" className="grid gap-6 lg:grid-cols-[0.9fr_1.1fr] lg:gap-10">
        <div className="space-y-4">
          <p className="text-sm font-semibold text-primary">
            {hi ? "पारदर्शिता से निर्मित" : "Honest by design"}
          </p>
          <h2 id="honest-by-design" className="text-2xl font-semibold sm:text-3xl">
            {hi
              ? "किसी स्वास्थ्य ऐप पर भरोसा करने से पहले की स्पष्टता।"
              : "Built for the moment before you trust a health app."}
          </h2>
          <p className="text-pretty text-base leading-relaxed text-ink-soft">
            {hi
              ? "स्वास्थ्य उपकरणों को यह स्पष्ट बताना चाहिए कि वे क्या जानते हैं और क्या नहीं। इसलिए हर सूची अपना स्रोत व अपडेट दिखाती है, अज्ञात विवरण अज्ञात ही रहते हैं, और AI उपलब्ध न होने पर साफ बताता है।"
              : "Health tools should be clear about what they know and what they don't. That is why mapped provider listings show their source and freshness, unsupported details stay unknown, and the assistant never pretends to be available when it isn't."}
          </p>
          <Link
            href="/privacy"
            className="inline-flex min-h-11 items-center gap-1.5 rounded-sm text-sm font-semibold text-primary underline-offset-4 hover:underline"
          >
            {hi ? "गोपनीयता, सहमति और डेटा के बारे में पढ़ें" : "Read about privacy, consent and data"}
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="grid gap-4">
          <Callout
            tone="warning"
            title={hi ? "मैप सूचियाँ क्लिनिकल सत्यापन नहीं हैं" : "Map listings are not clinical verification"}
            role="note"
          >
            <p>
              {hi
                ? "अस्पतालों की स्थिति OpenStreetMap योगदानकर्ताओं से आती है और पुरानी या अधूरी हो सकती है। पंजीकरण, सेवाएं, समय और संपर्क नंबर सीधे अस्पताल से जांचें।"
                : "Provider locations come from OpenStreetMap contributors and may be incomplete or out of date. Confirm registration, services, hours and contact details directly with the facility."}
            </p>
          </Callout>
          <Callout
            tone="info"
            title={hi ? "ये अनुमान हैं, पक्का कोटेशन नहीं" : "Estimates, not quotations"}
            role="note"
          >
            <p>
              {hi
                ? "खर्च अनुमान केवल आधिकारिक या दर्ज स्रोत वाली दरों का उपयोग करता है। यदि किसी सेवा का डेटा नहीं है, तो मनगढ़ंत राशि नहीं दिखाई जाती।"
                : "The estimator uses only current source-backed price records entered by an administrator. If no records are available for a service, it will not invent a range."}
            </p>
          </Callout>
          <Callout
            tone="success"
            title={
              hi
                ? "एक AI सहायक जो 'उपलब्ध नहीं' कह सकता है"
                : "An AI assistant that can say “not available”"
            }
            role="note"
          >
            <p>
              {hi
                ? "AI चैट केवल तभी चलता है जब सर्वर पर API कुंजी सेट हो। इसके बिना यह स्पष्ट स्थिति दिखाकर ऑफ़लाइन देखभाल गाइड की ओर ले जाता है। आपातकालीन लक्षणों पर हमेशा 108 कॉल की सलाह मिलती है।"
                : "AI chat only works when the server has been configured with a provider key. Without one, the app shows an honest unavailable state and points you to the rule-based care guide, which works offline from any AI. Emergency symptoms always return 108 guidance."}
            </p>
          </Callout>
        </div>
      </section>

      {/* CTA band */}
      <section className="relative overflow-hidden rounded-3xl bg-[#0f2c28] px-6 py-10 text-[#e8f1ee] sm:px-10 sm:py-12">
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl space-y-2.5">
            <p className="text-sm font-semibold text-[#8fd0c4]">
              {hi ? "जहां हैं, वहीं से शुरू करें" : "Start where you are"}
            </p>
            <h2 className="text-2xl font-semibold text-white sm:text-3xl">
              {hi ? "स्पष्ट अगला कदम बस कुछ मिनट दूर है।" : "A clearer next step is a few minutes away."}
            </h2>
            <p className="text-pretty text-sm leading-relaxed text-[#c3d8d1] sm:text-base">
              {hi
                ? "बिना खाता बनाए खोजें। खाता केवल तभी बनाएं जब आप अस्पताल सहेजना या निजी इलाज योजना रखना चाहें।"
                : "Search without an account. Create one only when you want to save providers or keep a private care plan."}
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <ButtonLink href="/providers" size="lg" className="bg-white text-[#0f2c28] hover:bg-[#e8f1ee]">
              <Search aria-hidden="true" />
              {hi ? "अस्पताल खोजें" : "Find care"}
            </ButtonLink>
            <ButtonLink
              href="/login"
              variant="outline"
              size="lg"
              className="border-white/25 bg-transparent text-white hover:bg-white/10"
            >
              <Lock aria-hidden="true" />
              {hi ? "डेमो साइन इन" : "Demo sign in"}
            </ButtonLink>
          </div>
        </div>
      </section>
    </div>
  );
}
