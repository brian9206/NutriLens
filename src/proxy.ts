import { NextResponse, type NextRequest } from "next/server";
import {
  LOCALE_COOKIE,
  LOCALE_HEADER,
  isExcludedPath,
  isPublicLocalizedPath,
  localizedHref,
  negotiateLocale,
  normalizeLocale,
  splitLocalePrefix,
  type Locale,
} from "@/lib/i18n/config";

// `middleware.ts` is deprecated in Next.js 16 and renamed to `proxy.ts`.
// Proxy runs on the Node.js runtime by default and must stay dependency-free
// (see the proxy docs: "you should not attempt relying on shared modules or globals"),
// which is why `@/lib/i18n/config` has no imports of its own.
//
// Responsibilities:
//  1. Public pages (/, /privacy, /terms) are locale-prefixed and get one canonical URL.
//  2. Everything else keeps its current URL; the locale travels in a request header.
//  3. The resolved locale is exposed to the app through `x-nutrilens-locale`.

const LOCALE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

function detectLocale(request: NextRequest): Locale {
  return (
    normalizeLocale(request.cookies.get(LOCALE_COOKIE)?.value) ??
    negotiateLocale(request.headers.get("accept-language"))
  );
}

/**
 * Forwards the locale to the render pipeline. The cookie is only written for
 * unprefixed routes: a visitor who follows a /zh-TW marketing link must not have
 * their in-app language changed as a side effect.
 */
function respondWithLocale(request: NextRequest, locale: Locale, persistCookie: boolean) {
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set(LOCALE_HEADER, locale);
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  if (persistCookie && !request.cookies.has(LOCALE_COOKIE)) {
    response.cookies.set(LOCALE_COOKIE, locale, {
      path: "/",
      maxAge: LOCALE_COOKIE_MAX_AGE,
      sameSite: "lax",
    });
  }
  return response;
}

function redirectTo(request: NextRequest, pathname: string) {
  const url = request.nextUrl.clone();
  url.pathname = pathname;
  return NextResponse.redirect(url);
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (isExcludedPath(pathname)) return NextResponse.next();

  const { locale: prefixedLocale, rest } = splitLocalePrefix(pathname);

  if (prefixedLocale) {
    // "/en/home" and friends: the prefix only applies to public pages, so strip it and
    // redirect to the canonical app URL instead of rendering a duplicate.
    if (!isPublicLocalizedPath(rest)) return redirectTo(request, rest);
    return respondWithLocale(request, prefixedLocale, false);
  }

  // Non-canonical prefix on a public page ("/EN/privacy", "/zh-tw/terms"): canonicalise.
  const segments = pathname.split("/");
  const candidate = normalizeLocale(segments[1] ?? "");
  const publicRest = `/${segments.slice(2).join("/")}`;
  if (candidate && isPublicLocalizedPath(publicRest)) {
    return redirectTo(request, localizedHref(publicRest, candidate));
  }

  const detected = detectLocale(request);
  if (isPublicLocalizedPath(pathname)) {
    return redirectTo(request, localizedHref(pathname, detected));
  }

  return respondWithLocale(request, detected, true);
}

export const config = {
  matcher: [
    // Skip API routes, Next internals, and static assets. `isExcludedPath` repeats this
    // check defensively for requests that still reach the proxy.
    "/((?!api|_next/static|_next/image|favicon.ico|icon.svg|icon-maskable.svg|manifest.webmanifest|sw.js).*)",
  ],
};
