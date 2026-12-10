import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Camera, ShieldCheck, UtensilsCrossed } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { assertLocale } from "@/lib/i18n/locale";
import { localizedHref } from "@/lib/i18n/config";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const locale = assertLocale((await params).lang);
  return {
    alternates: {
      canonical: localizedHref("/", locale),
      languages: { en: "/en", "zh-TW": "/zh-TW" },
    },
  };
}

export default async function LandingPage({ params }: { params: Promise<{ lang: string }> }) {
  const locale = assertLocale((await params).lang);
  const dict = await getDictionary(locale);
  const { marketing } = dict;
  return (
    <div className="mx-auto flex min-h-dvh max-w-2xl flex-col px-6 py-8">
      <header className="flex items-center justify-between">
        <span className="font-display text-2xl font-extrabold tracking-tight text-amber-400">NutriLens</span>
        <Button asChild variant="ghost"><Link href="/sign-in">{marketing.signIn}</Link></Button>
      </header>
      <section className="flex flex-1 flex-col justify-center py-16">
        <span className="mb-5 w-fit rounded-full bg-amber-500/10 px-3 py-1 text-xs font-bold uppercase tracking-widest text-amber-400">{marketing.badge}</span>
        <h1 className="font-display text-5xl font-extrabold leading-[1.05] tracking-[-0.05em] text-zinc-50">
          {marketing.heroTitle}
          <br />
          <span className="text-amber-400">{marketing.heroAccent}</span>
        </h1>
        <p className="mt-6 max-w-lg text-base leading-7 text-zinc-400">{marketing.heroCopy}</p>
        <div className="mt-8 flex gap-3">
          <Button asChild size="lg"><Link href="/sign-in">{marketing.continueWithGoogle} <ArrowRight className="size-4" /></Link></Button>
        </div>
        <div className="mt-12 grid gap-3 sm:grid-cols-3">
          {[
            { icon: Camera, title: marketing.capture, copy: marketing.captureCopy },
            { icon: ShieldCheck, title: marketing.review, copy: marketing.reviewCopy },
            { icon: UtensilsCrossed, title: marketing.log, copy: marketing.logCopy },
          ].map(({ icon: Icon, title, copy }) => (
            <div key={title} className="rounded-2xl border border-zinc-800 bg-zinc-900 p-4">
              <Icon className="mb-3 size-5 text-amber-400" />
              <p className="font-semibold text-zinc-100">{title}</p>
              <p className="mt-1 text-xs leading-5 text-zinc-400">{copy}</p>
            </div>
          ))}
        </div>
      </section>
      <footer className="flex gap-5 border-t border-zinc-800 pt-6 text-xs text-zinc-500">
        <Link href={localizedHref("/privacy", locale)} className="hover:text-zinc-300">{marketing.privacy}</Link>
        <Link href={localizedHref("/terms", locale)} className="hover:text-zinc-300">{marketing.terms}</Link>
        <span>{marketing.disclaimer}</span>
      </footer>
    </div>
  );
}
