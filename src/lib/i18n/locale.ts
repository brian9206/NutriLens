import "server-only";
import { cache } from "react";
import { notFound } from "next/navigation";
import { cookies, headers } from "next/headers";
import {
  DEFAULT_LOCALE,
  LOCALE_COOKIE,
  LOCALE_HEADER,
  isLocale,
  negotiateLocale,
  normalizeLocale,
  type Locale,
} from "./config";
import { getDictionary, type Dictionary } from "./dictionaries";

/**
 * The single server-side locale resolver. `proxy.ts` sets `x-nutrilens-locale` on every
 * request (from the URL prefix for public routes, otherwise from cookie/Accept-Language),
 * so this normally reads exactly one header. The cookie and Accept-Language fallbacks
 * only apply if a request bypasses the proxy.
 *
 * Wrapped in `cache()` so a layout and its children share one resolution per request.
 */
export const resolveLocale = cache(async (): Promise<Locale> => {
  const requestHeaders = await headers();
  const fromProxy = normalizeLocale(requestHeaders.get(LOCALE_HEADER));
  if (fromProxy) return fromProxy;
  const cookieStore = await cookies();
  const fromCookie = normalizeLocale(cookieStore.get(LOCALE_COOKIE)?.value);
  if (fromCookie) return fromCookie;
  return negotiateLocale(requestHeaders.get("accept-language")) ?? DEFAULT_LOCALE;
});

/** Dictionary for the current request. Server Components only. */
export async function getRequestDictionary(): Promise<Dictionary> {
  return getDictionary(await resolveLocale());
}

/**
 * Validates a `[lang]` route segment. The `[lang]` segment also matches stray
 * one-segment URLs, so an unsupported value must 404 rather than render English.
 */
export function assertLocale(value: string): Locale {
  if (!isLocale(value)) notFound();
  return value;
}

export type { Dictionary };
