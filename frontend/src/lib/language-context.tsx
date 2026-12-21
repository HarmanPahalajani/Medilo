"use client";

import {
  DICTIONARY,
  SUPPORTED_LANGUAGES,
  translate,
  type AppLanguage,
  type TranslationKey,
} from "@medilo/shared";
import { useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

const STORAGE_KEY = "medilo_language";
export const LOCALE_COOKIE = "medilo_lang";

function writeLocaleCookie(next: AppLanguage) {
  try {
    document.cookie = `${LOCALE_COOKIE}=${next}; path=/; max-age=31536000; SameSite=Lax`;
  } catch {
    // Ignore cookie errors in restricted contexts
  }
}

function readLocaleCookie(): AppLanguage | null {
  try {
    const match = document.cookie.match(/(?:^|;\s*)medilo_lang=(en|hi)(?:;|$)/);
    return match ? (match[1] as AppLanguage) : null;
  } catch {
    return null;
  }
}

export interface LanguageContextValue {
  lang: AppLanguage;
  locale: AppLanguage;
  setLang: (lang: AppLanguage) => void;
  setLocale: (lang: AppLanguage) => void;
  toggleLang: () => void;
  t: (key: TranslationKey) => string;
  L: (en: string, hi: string) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({
  children,
  initialLang = "en",
}: {
  children: ReactNode;
  initialLang?: AppLanguage;
}) {
  const router = useRouter();
  const [lang, setLangState] = useState<AppLanguage>(initialLang);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    try {
      const cookieLang = readLocaleCookie();
      if (cookieLang) {
        if (cookieLang !== lang) {
          setLangState(cookieLang);
        }
        window.localStorage.setItem(STORAGE_KEY, cookieLang);
        return;
      }
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved && (SUPPORTED_LANGUAGES as readonly string[]).includes(saved)) {
        const next = saved as AppLanguage;
        writeLocaleCookie(next);
        if (next !== initialLang) {
          setLangState(next);
          router.refresh();
        }
      }
    } catch {
      // Ignore storage errors in restricted contexts
    }
    // Run once on mount to align cookie with legacy localStorage preferences.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setLang = useCallback(
    (next: AppLanguage) => {
      setLangState(next);
      try {
        window.localStorage.setItem(STORAGE_KEY, next);
        document.documentElement.lang = next;
      } catch {
        // Ignore storage errors
      }
      writeLocaleCookie(next);
      router.refresh();
    },
    [router],
  );

  const toggleLang = useCallback(() => {
    setLang(lang === "en" ? "hi" : "en");
  }, [lang, setLang]);

  const t = useCallback((key: TranslationKey) => translate(lang, key), [lang]);
  const L = useCallback((en: string, hi: string) => (lang === "hi" ? hi : en), [lang]);

  const value = useMemo<LanguageContextValue>(
    () => ({
      lang,
      locale: lang,
      setLang,
      setLocale: setLang,
      toggleLang,
      t,
      L,
    }),
    [lang, setLang, toggleLang, t, L],
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    return {
      lang: "en",
      locale: "en",
      setLang: () => undefined,
      setLocale: () => undefined,
      toggleLang: () => undefined,
      t: (key: TranslationKey) => DICTIONARY.en[key],
      L: (en: string) => en,
    };
  }
  return ctx;
}

export function useLocale(): LanguageContextValue {
  return useLanguage();
}

export function pickLocale<T>(lang: AppLanguage, en: T, hi: T): T {
  return lang === "hi" ? hi : en;
}
