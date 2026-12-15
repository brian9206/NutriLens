import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { requireUser } from "@/lib/auth/require-user";
import { prisma } from "@/lib/db";
import { Card } from "@/components/ui/card";
import { AppHeader } from "@/components/navigation/app-header";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { toLocale } from "@/lib/i18n/config";
import { createTranslator } from "@/lib/i18n/t";
import { SessionsActions } from "./sessions-actions";

export const metadata = { title: "Privacy and sessions" };

export default async function SessionsPage() {
  const user = await requireUser();
  const locale = toLocale(user.locale);
  const dict = await getDictionary(locale);
  const t = createTranslator(locale, dict);
  const s = dict.sessions;
  const sessions = await prisma.session.findMany({ where: { userId: user.id, expires: { gt: new Date() } }, orderBy: { expires: "desc" } });
  return <><AppHeader name={user.name} image={user.image} /><div className="page-shell"><Link href="/account" className="inline-flex min-h-11 items-center gap-2 text-xs text-zinc-400"><ArrowLeft className="size-4" />{s.back}</Link><h1 className="font-display text-3xl font-extrabold">{s.title}</h1>
    <div className="mt-5 grid gap-4 md:grid-cols-2 md:items-start">
      <Card className="mt-0"><h2 className="flex items-center gap-2 font-display text-lg font-bold"><ShieldCheck className="size-5 text-amber-400" />{s.activeTitle}</h2><p className="mt-2 text-sm text-zinc-400">{t("sessions.activeCopy", { count: sessions.length })}</p><SessionsActions /></Card>
      <Card className="mt-0"><h2 className="font-display text-lg font-bold">{s.aiConsentTitle}</h2><p className="mt-2 text-sm leading-6 text-zinc-400">{s.aiConsentBody}</p><p className="mt-2 text-xs text-zinc-500">{s.policyVersion}</p></Card>
      <Card className="mt-0 md:col-span-2"><h2 className="font-display text-lg font-bold">{s.retentionTitle}</h2><p className="mt-2 text-sm leading-6 text-zinc-400">{s.retentionBody}</p></Card>
    </div>
  </div></>;
}
