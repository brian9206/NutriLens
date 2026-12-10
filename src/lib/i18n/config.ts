// Single source of truth for supported locales and the public-path prefix policy.
// This module must stay dependency-free: `src/proxy.ts` imports it and the Next.js
// proxy docs warn against relying on shared modules or heavy dependencies there.

export const LOCALES = ["en", "zh-TW"] as const;
export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = "en";

export const LOCALE_COOKIE = "NEXT_LOCALE";
export const LOCALE_HEADER = "x-nutrilens-locale";

// Native labels for the account-page switcher.
export const LOCALE_LABELS: Record<Locale, string> = {
  en: "English",
  "zh-TW": "繁體中文",
};

/**
 * Language name handed to the AI model so generated prose (summaries, insights, tags,
 * alternative suggestions) comes back in the user's language. Kept deliberately
 * explicit: "Traditional Chinese (Taiwan)" steers the model toward Traditional script
 * far more reliably than "zh-TW" does.
 */
export const LANGUAGE_NAMES: Record<Locale, string> = {
  en: "English",
  "zh-TW": "Traditional Chinese (Taiwan, Traditional script)",
};

// Only these public paths are locale-prefixed. App routes, /sign-in, /offline and
// /shared/[token] stay unprefixed and resolve their locale from cookie/Accept-Language
// instead. Exact match — "/" must never act as a prefix match.
export const PUBLIC_LOCALE_PATHS = ["/", "/privacy", "/terms"] as const;

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (LOCALES as readonly string[]).includes(value);
}

/**
 * Normalises any BCP-47-ish tag to a supported locale, or null when unsupported.
 * Legacy rows store "en-US", and browsers report zh-Hant/zh-HK/zh-MO for Traditional
 * Chinese. Simplified Chinese (zh-CN/zh-Hans) is not supported, so it resolves to null
 * and callers fall back to the default locale.
 */
export function normalizeLocale(value: string | null | undefined): Locale | null {
  if (!value) return null;
  const tag = value.trim().toLowerCase().replace(/_/g, "-");
  if (!tag) return null;
  if (tag === "en" || tag.startsWith("en-")) return "en";
  if (tag === "zh-tw" || tag === "zh-hk" || tag === "zh-mo") return "zh-TW";
  if (tag.startsWith("zh-hant")) return "zh-TW";
  return null;
}

/** Coerces any stored value (e.g. legacy `User.locale = "en-US"`) to a supported locale. */
export function toLocale(value: string | null | undefined): Locale {
  return normalizeLocale(value) ?? DEFAULT_LOCALE;
}

/** Picks the best supported locale from an Accept-Language header. */
export function negotiateLocale(acceptLanguage: string | null | undefined): Locale {
  if (!acceptLanguage) return DEFAULT_LOCALE;
  const ranked = acceptLanguage
    .split(",")
    .map((part, index) => {
      const [tag, ...params] = part.trim().split(";");
      const q = params
        .map((param) => param.trim())
        .find((param) => param.startsWith("q="));
      const quality = q ? Number(q.slice(2)) : 1;
      return { tag: tag.trim(), quality: Number.isFinite(quality) ? quality : 0, index };
    })
    .filter((entry) => entry.tag && entry.quality > 0)
    .sort((a, b) => b.quality - a.quality || a.index - b.index);
  for (const entry of ranked) {
    const locale = normalizeLocale(entry.tag);
    if (locale) return locale;
    // A wildcard or an unknown tag should not short-circuit a later supported tag.
  }
  return DEFAULT_LOCALE;
}

function trimTrailingSlash(pathname: string): string {
  return pathname.length > 1 && pathname.endsWith("/") ? pathname.replace(/\/+$/, "") : pathname;
}

/** True when the path should be served with a locale prefix (and redirected to one). */
export function isPublicLocalizedPath(pathname: string): boolean {
  const clean = trimTrailingSlash(pathname);
  return (PUBLIC_LOCALE_PATHS as readonly string[]).includes(clean);
}

/**
 * Splits "/zh-TW/privacy" into { locale: "zh-TW", rest: "/privacy" }.
 * Only the canonical spelling we emit is treated as already-prefixed, so "/EN/privacy"
 * or "/zh-tw/privacy" fall through and get redirected to the canonical URL instead of
 * silently rendering a duplicate.
 */
export function splitLocalePrefix(pathname: string): { locale: Locale | null; rest: string } {
  const segments = pathname.split("/");
  const candidate = segments[1] ?? "";
  const locale = normalizeLocale(candidate);
  if (!locale || candidate !== locale) return { locale: null, rest: pathname };
  const rest = `/${segments.slice(2).join("/")}`;
  return { locale, rest: rest === "/" ? "/" : trimTrailingSlash(rest) };
}

/** Builds the public prefix for a path, leaving app routes untouched. */
export function localizedHref(href: string, locale: Locale): string {
  if (!href.startsWith("/")) return href;
  const queryIndex = href.indexOf("?");
  const rawPath = queryIndex === -1 ? href : href.slice(0, queryIndex);
  const query = queryIndex === -1 ? "" : href.slice(queryIndex);
  const { locale: existing, rest } = splitLocalePrefix(rawPath);
  const path = existing ? rest : rawPath;
  if (!isPublicLocalizedPath(path)) return href;
  const prefixed = path === "/" ? `/${locale}` : `/${locale}${trimTrailingSlash(path)}`;
  return `${prefixed}${query}`;
}

/** Strips a locale prefix if present, otherwise returns the path unchanged. */
export function stripLocalePrefix(pathname: string): string {
  const { locale, rest } = splitLocalePrefix(pathname);
  return locale ? rest : pathname;
}

/** True for paths that must never be redirected or prefixed. */
export function isExcludedPath(pathname: string): boolean {
  return (
    pathname.startsWith("/api/") ||
    pathname === "/api" ||
    pathname.startsWith("/_next/") ||
    pathname.startsWith("/_vercel/") ||
    /\.[^/]+$/.test(pathname)
  );
}
