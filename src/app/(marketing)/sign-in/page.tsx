import Link from "next/link";
import { redirect } from "next/navigation";
import { auth, signIn } from "@/lib/auth";
import { env } from "@/lib/env";
import { Button } from "@/components/ui/button";
import { getRequestDictionary, resolveLocale } from "@/lib/i18n/locale";
import { localizedHref } from "@/lib/i18n/config";

export default async function SignInPage() {
  const session = await auth();
  if (session?.user) redirect("/home");
  const configured = Boolean(env.AUTH_GOOGLE_ID && env.AUTH_GOOGLE_SECRET);
  const locale = await resolveLocale();
  const dict = await getRequestDictionary();

  // Server Actions cannot read `next/root-params`, and /sign-in is unprefixed, so the
  // redirect target stays a plain app route.
  async function googleSignIn() {
    "use server";
    await signIn("google", { redirectTo: "/home" });
  }

  return (
    <main id="main" className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-6 py-12">
      <Link href={localizedHref("/", locale)} className="font-display text-2xl font-extrabold text-amber-400">NutriLens</Link>
      <h1 className="mt-12 font-display text-4xl font-extrabold tracking-tight text-zinc-50">{dict.auth.title}</h1>
      <p className="mt-3 text-sm leading-6 text-zinc-400">{dict.auth.copy}</p>
      <form action={googleSignIn} className="mt-8">
        <Button type="submit" size="lg" className="w-full" disabled={!configured}>{dict.auth.continueWithGoogle}</Button>
      </form>
      {!configured && <p className="mt-4 rounded-xl bg-amber-500/10 p-3 text-xs leading-5 text-amber-200">{dict.auth.notConfigured}</p>}
      <p className="mt-8 text-center text-xs leading-5 text-zinc-500">
        {dict.auth.agreePrefix} <Link href={localizedHref("/terms", locale)} className="text-zinc-300 underline">{dict.auth.terms}</Link> {dict.auth.and} <Link href={localizedHref("/privacy", locale)} className="text-zinc-300 underline">{dict.auth.privacy}</Link>.
      </p>
    </main>
  );
}
