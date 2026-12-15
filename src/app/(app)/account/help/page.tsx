import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getRequestDictionary, resolveLocale } from "@/lib/i18n/locale";
import { createTranslator } from "@/lib/i18n/t";
import { localizedHref } from "@/lib/i18n/config";
import { requireUser } from "@/lib/auth/require-user";
import { AppHeader } from "@/components/navigation/app-header";

export const metadata = { title: "Help and support" };

const FAQ_KEYS = [
  ["help.q1", "help.a1"],
  ["help.q2", "help.a2"],
  ["help.q3", "help.a3"],
  ["help.q4", "help.a4"],
  ["help.q5", "help.a5"],
  ["help.q6", "help.a6"],
  ["help.q7", "help.a7"],
] as const;

export default async function HelpPage() {
  // Unprefixed authenticated route: this page is not DB-scoped, so the request locale
  // (cookie/header) is the right source and matches the account locale after cookie sync.
  const locale = await resolveLocale();
  const dict = await getRequestDictionary();
  const t = createTranslator(locale, dict);
  const user = await requireUser();
  return <><AppHeader name={user.name} image={user.image} /><div className="page-shell"><Link href="/account" className="inline-flex min-h-11 items-center gap-2 text-xs text-zinc-400"><ArrowLeft className="size-4" />{dict.help.back}</Link><h1 className="font-display text-3xl font-extrabold">{dict.help.title}</h1>
    <div className="mt-5 grid gap-2 md:grid-cols-2 md:items-start">
      {FAQ_KEYS.map(([question, answer]) => <details key={question} className="rounded-2xl border border-zinc-800 bg-zinc-900 p-4"><summary className="cursor-pointer text-sm font-semibold">{t(question)}</summary><p className="mt-2 text-xs leading-5 text-zinc-400">{t(answer)}</p></details>)}
    </div>
    <div className="mt-5 rounded-2xl bg-zinc-900 p-4 text-xs leading-5 text-zinc-400"><p className="font-bold text-zinc-200">{dict.help.attributionTitle}</p><p className="mt-1">{dict.help.attributionBody}</p><p className="mt-2"><Link href={localizedHref("/privacy", locale)} className="text-amber-400">{dict.help.privacy}</Link> · <Link href={localizedHref("/terms", locale)} className="text-amber-400">{dict.help.terms}</Link></p></div>
  </div></>;
}
