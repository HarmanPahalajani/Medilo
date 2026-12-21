import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { createContext, useCallback, useContext, useEffect, useState } from "react";

export type AppLanguage = "en" | "hi";

const STORAGE_KEY = "medilo_lang_v1";

const STRINGS = {
  en: {
    brandTagline: "Know the real cost of care.",
    tabProviders: "Providers",
    tabEstimate: "Estimate",
    tabGuide: "Guide",
    tabCarePlan: "Care Plan",
    tabAccount: "Account",
    emergencyTitle: "Medical emergency?",
    emergencyBody: "Call 108 or 112 now, or go to the nearest ER.",
    sosShort: "SOS",
    searchPlaceholder: "City (e.g. Jaipur, Lucknow)",
    searchButton: "Search",
    emptyProviders: "No matching providers found. Try another city.",
    openDirections: "Open directions",
    estimateButton: "Compare costs",
    estimateDisclaimer: "Indicative ranges only. Confirm written estimates with the hospital.",
    guidePlaceholder: "Ask about costs, tests, or which department to see…",
    guideSend: "Ask",
    signInPrompt: "Sign in to view your private care plan, reminders, and saved providers.",
    signIn: "Sign in",
    createAccount: "Create account",
    signOut: "Sign out",
    demoPatient: "Fill demo patient",
    language: "Language",
    eraseCareData: "Erase care data",
    deleteAccount: "Delete account",
    saveProvider: "Save provider",
    savedProvider: "Saved",
    estimateHere: "Estimate this treatment",
    call: "Call",
    website: "Website",
    helplinesTitle: "Emergency & Support Helplines",
    apiStatus: "Live API Status",
    planned: "Planned",
    paid: "Paid",
    total: "Total",
    reminders: "Reminders",
    appointments: "Appointments",
    expenses: "Expenses",
    savedProviders: "Saved providers",
  },
  hi: {
    brandTagline: "इलाज की असली कीमत जानें।",
    tabProviders: "अस्पताल",
    tabEstimate: "खर्च अनुमान",
    tabGuide: "गाइड",
    tabCarePlan: "योजना",
    tabAccount: "खाता",
    emergencyTitle: "मेडिकल इमरजेंसी?",
    emergencyBody: "तुरंत 108 या 112 पर कॉल करें या नजदीकी अस्पताल जाएं।",
    sosShort: "SOS",
    searchPlaceholder: "शहर (जैसे जयपुर, लखनऊ)",
    searchButton: "खोजें",
    emptyProviders: "कोई मिलान करने वाला अस्पताल नहीं मिला। दूसरा शहर आज़माएं।",
    openDirections: "रास्ता देखें",
    estimateButton: "खर्च तुलना करें",
    estimateDisclaimer: "यह केवल अनुमानित सीमा है। अस्पताल से लिखित अनुमान अवश्य लें।",
    guidePlaceholder: "खर्च, जांच या सही विभाग के बारे में पूछें…",
    guideSend: "पूछें",
    signInPrompt: "अपनी निजी देखभाल योजना, रिमाइंडर और सहेजे गए अस्पताल देखने के लिए साइन इन करें।",
    signIn: "साइन इन",
    createAccount: "खाता बनाएं",
    signOut: "साइन आउट",
    demoPatient: "डेमो मरीज़ विवरण भरें",
    language: "भाषा",
    eraseCareData: "देखभाल डेटा मिटाएं",
    deleteAccount: "खाता हटाएं",
    saveProvider: "अस्पताल सहेजें",
    savedProvider: "सहेजा गया",
    estimateHere: "इस शहर में खर्च अनुमान देखें",
    call: "कॉल करें",
    website: "वेबसाइट",
    helplinesTitle: "आपातकालीन और सहायता हेल्पलाइन",
    apiStatus: "लाइव API स्थिति",
    planned: "योजित",
    paid: "भुगतान किया",
    total: "कुल",
    reminders: "रिमाइंडर",
    appointments: "अपॉइंटमेंट",
    expenses: "खर्चे",
    savedProviders: "सहेजे गए अस्पताल",
  },
} as const satisfies Record<AppLanguage, Record<string, string>>;

export type MobileStringKey = keyof (typeof STRINGS)["en"];

interface LanguageContextValue {
  lang: AppLanguage;
  toggleLang: () => void;
  t: (key: MobileStringKey) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLang] = useState<AppLanguage>("en");

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((value) => {
        if (value === "en" || value === "hi") setLang(value);
      })
      .catch(() => {});
  }, []);

  const toggleLang = useCallback(() => {
    setLang((current) => {
      const next: AppLanguage = current === "en" ? "hi" : "en";
      AsyncStorage.setItem(STORAGE_KEY, next).catch(() => {});
      return next;
    });
  }, []);

  const t = useCallback((key: MobileStringKey) => STRINGS[lang][key] ?? STRINGS.en[key], [lang]);

  return (
    <LanguageContext.Provider value={{ lang, toggleLang, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error("useLanguage must be used inside LanguageProvider");
  return ctx;
}
