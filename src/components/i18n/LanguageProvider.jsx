import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { DirectionProvider } from "@/components/ui/direction";
import { LOCALES, translate } from "@/lib/i18n";

const LanguageContext = createContext(null);
const STORAGE_KEY = "pos_language";

function getLocaleMeta(code) {
  return LOCALES.find((l) => l.code === code) || LOCALES[0];
}

export function LanguageProvider({ children }) {
  const [locale, setLocaleState] = useState("en");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const saved =
      typeof window !== "undefined"
        ? window.localStorage.getItem(STORAGE_KEY)
        : null;
    if (saved && LOCALES.some((l) => l.code === saved)) {
      setLocaleState(saved);
    }
    setReady(true);
  }, []);

  const dir = getLocaleMeta(locale).dir;

  useEffect(() => {
    if (!ready || typeof document === "undefined") return;
    document.documentElement.lang = locale;
    document.documentElement.dir = dir;
    window.localStorage.setItem(STORAGE_KEY, locale);
  }, [locale, dir, ready]);

  const setLocale = useCallback((code) => {
    if (!LOCALES.some((l) => l.code === code)) return;
    setLocaleState(code);
  }, []);

  const t = useCallback(
    (key, vars) => translate(locale, key, vars),
    [locale]
  );

  const value = useMemo(
    () => ({
      locale,
      setLocale,
      t,
      dir,
      locales: LOCALES,
    }),
    [locale, setLocale, t, dir]
  );

  return (
    <LanguageContext.Provider value={value}>
      <DirectionProvider direction={dir}>
        <div dir={dir} lang={locale} className="min-h-[100dvh]">
          {children}
        </div>
      </DirectionProvider>
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error("useLanguage must be used within LanguageProvider");
  }
  return ctx;
}
