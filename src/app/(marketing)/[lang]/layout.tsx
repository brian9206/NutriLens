import { assertLocale } from "@/lib/i18n/locale";

/**
 * Guards the `[lang]` segment. `/[lang]` also matches any stray one-segment URL, so an
 * unsupported value must 404 instead of rendering English content under a bogus locale.
 *
 * Note: `[lang]` sits BELOW the root layout, so it is a regular route parameter, not a
 * root parameter — `next/root-params` cannot see it. Each route reads `params.lang`.
 */
export default async function LocalizedMarketingLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  assertLocale(lang);
  return children;
}
