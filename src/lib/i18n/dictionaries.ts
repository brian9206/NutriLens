import { DEFAULT_LOCALE, type Locale } from "./config";
import type { Dictionary } from "./dictionaries/en";

// Lazy per-locale loaders so only the active dictionary is pulled in. The docs'
// `getDictionary` pattern; kept as an explicit-locale signature because
// `next/root-params` is unavailable in Route Handlers and Server Actions.
const loaders: Record<Locale, () => Promise<Dictionary>> = {
  en: () => import("./dictionaries/en").then((module) => module.default),
  "zh-TW": () => import("./dictionaries/zh-TW").then((module) => module.default as Dictionary),
};

export async function getDictionary(locale: Locale): Promise<Dictionary> {
  const load = loaders[locale] ?? loaders[DEFAULT_LOCALE];
  return load();
}

export type { Dictionary };
