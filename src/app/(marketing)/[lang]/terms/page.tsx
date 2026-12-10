import type { Metadata } from "next";
import Link from "next/link";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { assertLocale } from "@/lib/i18n/locale";
import { localizedHref } from "@/lib/i18n/config";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const locale = assertLocale((await params).lang);
  const dict = await getDictionary(locale);
  return {
    title: dict.terms.title,
    alternates: {
      canonical: localizedHref("/terms", locale),
      languages: { en: "/en/terms", "zh-TW": "/zh-TW/terms" },
    },
  };
}

export default async function TermsPage({ params }: { params: Promise<{ lang: string }> }) {
  const locale = assertLocale((await params).lang);
  const dict = await getDictionary(locale);
  const { terms } = dict;
  return (
    <article className="mx-auto max-w-2xl px-6 py-12 text-sm leading-7 text-zinc-400">
      <Link href={localizedHref("/", locale)} className="text-xs font-bold text-amber-400">← NutriLens</Link>
      <h1 className="mt-8 font-display text-4xl font-extrabold text-zinc-50">{terms.title}</h1>
      <div className="mt-8 space-y-6">
        <p>{terms.body1}</p>
        <p>{terms.body2}</p>
        <p>{terms.body3}</p>
        <p>{terms.body4}</p>
      </div>
    </article>
  );
}
