import type { Metadata } from "next";
import Link from "next/link";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { assertLocale } from "@/lib/i18n/locale";
import { localizedHref } from "@/lib/i18n/config";
import { BrandLogo } from "@/components/ui/logo";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const locale = assertLocale((await params).lang);
  const dict = await getDictionary(locale);
  return {
    title: dict.privacy.title,
    alternates: {
      canonical: localizedHref("/privacy", locale),
      languages: { en: "/en/privacy", "zh-TW": "/zh-TW/privacy" },
    },
  };
}

export default async function PrivacyPage({ params }: { params: Promise<{ lang: string }> }) {
  const locale = assertLocale((await params).lang);
  const dict = await getDictionary(locale);
  const { privacy: p } = dict;
  return (
    <article className="mx-auto max-w-2xl px-6 py-12 text-sm leading-7 text-zinc-400">
      <Link href={localizedHref("/", locale)} aria-label="NutriLens" className="inline-flex">
        <BrandLogo markClassName="size-6 rounded-[0.45rem]" wordmarkClassName="text-sm" />
      </Link>
      <h1 className="mt-8 font-display text-4xl font-extrabold text-zinc-50">{p.title}</h1>
      <p className="mt-2 text-xs text-zinc-500">{p.policyVersion}</p>
      <section className="mt-8 space-y-6">
        <div><h2 className="font-display text-lg font-bold text-zinc-100">{p.storedTitle}</h2><p>{p.storedBody}</p></div>
        <div><h2 className="font-display text-lg font-bold text-zinc-100">{p.aiTitle}</h2><p>{p.aiBody}</p></div>
        <div><h2 className="font-display text-lg font-bold text-zinc-100">{p.allergenTitle}</h2><p>{p.allergenBody}</p></div>
        <div><h2 className="font-display text-lg font-bold text-zinc-100">{p.controlsTitle}</h2><p>{p.controlsBody}</p></div>
        <div><h2 className="font-display text-lg font-bold text-zinc-100">{p.localTitle}</h2><p>{p.localBody}</p></div>
      </section>
    </article>
  );
}
