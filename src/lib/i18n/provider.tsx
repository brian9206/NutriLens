"use client";

import { createContext, useContext, useMemo } from "react";
import type { Locale } from "./config";
import type { Dictionary } from "./dictionaries/en";
import { createTranslator, type Translator } from "./t";

type LocaleContextValue = { locale: Locale; t: Translator };

const LocaleContext = createContext<LocaleContextValue | null>(null);

/**
 * Seeded from the server-rendered locale. Never derive the initial locale from
 * `navigator.language` on the client — that would disagree with the server HTML and
 * cause a hydration mismatch.
 */
export function LocaleProvider({
  locale,
  dictionary,
  children,
}: {
  locale: Locale;
  dictionary: Dictionary;
  children: React.ReactNode;
}) {
  const value = useMemo<LocaleContextValue>(
    () => ({ locale, t: createTranslator(locale, dictionary) }),
    [locale, dictionary],
  );
  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

function useLocaleContext(): LocaleContextValue {
  const context = useContext(LocaleContext);
  if (!context) {
    throw new Error("useT/useLocale must be used inside <LocaleProvider> (see src/app/layout.tsx).");
  }
  return context;
}

export function useLocale(): Locale {
  return useLocaleContext().locale;
}

export function useT(): Translator {
  return useLocaleContext().t;
}
