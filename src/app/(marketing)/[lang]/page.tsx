import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, Camera, UtensilsCrossed } from "lucide-react";
import { auth, signIn } from "@/lib/auth";
import { env } from "@/lib/env";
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
  const session = await auth();
  if (session?.user) redirect("/home");
  const dict = await getDictionary(locale);
  const { marketing } = dict;
  const configured = Boolean(env.AUTH_GOOGLE_ID && env.AUTH_GOOGLE_SECRET);

  // This page is the sign-in screen: there is no separate auth route. Server Actions cannot
  // read `next/root-params`, so the redirect target stays a plain app route.
  async function googleSignIn() {
    "use server";
    await signIn("google", { redirectTo: "/home" });
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-2xl flex-col px-6 py-8 lg:max-w-6xl lg:px-10 lg:py-10">
      <header className="flex items-center justify-between">
        <span className="font-display text-2xl font-extrabold tracking-tight text-amber-400">NutriLens</span>
      </header>
      <section className="flex flex-1 flex-col justify-center py-16 lg:grid lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:items-center lg:gap-16 lg:py-20">
        <div>
          <span className="mb-5 w-fit rounded-full bg-amber-500/10 px-3 py-1 text-xs font-bold uppercase tracking-widest text-amber-400">{marketing.badge}</span>
          <h1 className="font-display text-5xl font-extrabold leading-[1.05] tracking-[-0.05em] text-zinc-50 md:text-6xl xl:text-7xl">
            {marketing.heroTitle}
            <br />
            <span className="text-amber-400">{marketing.heroAccent}</span>
          </h1>
          <p className="mt-6 max-w-lg text-base leading-7 text-zinc-400">{marketing.heroCopy}</p>
          <form action={googleSignIn} className="mt-8">
            <Button type="submit" size="lg" disabled={!configured}>
              {marketing.continueWithGoogle} <ArrowRight className="size-4" />
            </Button>
          </form>
          {!configured && <p className="mt-4 max-w-lg rounded-xl bg-amber-500/10 p-3 text-xs leading-5 text-amber-200">{marketing.notConfigured}</p>}
          <p className="mt-4 max-w-lg text-xs leading-5 text-zinc-500">
            {marketing.agreePrefix} <Link href={localizedHref("/terms", locale)} className="text-zinc-300 underline">{marketing.terms}</Link> {marketing.and} <Link href={localizedHref("/privacy", locale)} className="text-zinc-300 underline">{marketing.privacyPolicy}</Link>.
          </p>
        </div>
        <div className="mt-12 grid gap-3 sm:grid-cols-2 lg:mt-0 lg:grid-cols-1">
          {[
            { icon: Camera, title: marketing.capture, copy: marketing.captureCopy },
            { icon: UtensilsCrossed, title: marketing.log, copy: marketing.logCopy },
          ].map(({ icon: Icon, title, copy }) => (
            <div key={title} className="rounded-2xl border border-zinc-800 bg-zinc-900 p-5 lg:p-6">
              <Icon className="mb-3 size-5 text-amber-400" />
              <p className="font-semibold text-zinc-100">{title}</p>
              <p className="mt-1 text-xs leading-5 text-zinc-400">{copy}</p>
            </div>
          ))}
        </div>
      </section>
      <footer className="flex flex-wrap gap-5 border-t border-zinc-800 pt-6 text-xs text-zinc-500">
        <Link href={localizedHref("/privacy", locale)} className="hover:text-zinc-300">{marketing.privacy}</Link>
        <Link href={localizedHref("/terms", locale)} className="hover:text-zinc-300">{marketing.terms}</Link>
        <span>{marketing.disclaimer}</span>
      </footer>
    </div>
  );
}
