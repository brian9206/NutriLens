import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { env } from "@/lib/env";
import { getRequestDictionary, resolveLocale } from "@/lib/i18n/locale";
import { BrandLogo } from "@/components/ui/logo";
import { createTranslator } from "@/lib/i18n/t";
import { InvitationForm } from "./invitation-form";

export async function generateMetadata(): Promise<Metadata> {
  const t = createTranslator(await resolveLocale(), await getRequestDictionary());
  return { title: t("invitation.title") };
}

/**
 * Landing point for a brand-new Google identity while public registration is disabled.
 * Reached from the `signIn` callback, which runs before the Prisma adapter would insert
 * the user, so no account exists until the invitation code is accepted here.
 */
export default async function InvitationPage({
  searchParams,
}: {
  searchParams: Promise<{ email?: string | string[] }>;
}) {
  if (env.ALLOW_PUBLIC_REGISTRATION) redirect("/");
  const { email } = await searchParams;
  if (typeof email !== "string" || !email.trim()) redirect("/");
  const session = await auth();
  if (session?.user) redirect("/home");

  const t = createTranslator(await resolveLocale(), await getRequestDictionary());
  return (
    <main id="main" className="flex min-h-dvh items-center justify-center bg-zinc-950 px-5 py-10 sm:px-8">
      <div className="w-full max-w-md rounded-2xl border border-zinc-800 bg-zinc-900 p-6 sm:p-8">
        <BrandLogo markClassName="size-9 rounded-[0.65rem]" wordmarkClassName="text-2xl" />
        <h1 className="mt-6 font-display text-2xl font-bold tracking-tight text-zinc-50">{t("invitation.title")}</h1>
        <p className="mt-3 text-sm leading-6 text-zinc-400">{t("invitation.body")}</p>
        <InvitationForm email={email.trim().toLowerCase()} />
      </div>
    </main>
  );
}
