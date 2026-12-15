import Link from "next/link";
import { ChevronRight, Download, Shield, UserRound } from "lucide-react";
import { requireUser } from "@/lib/auth/require-user";
import { prisma } from "@/lib/db";
import { AppHeader } from "@/components/navigation/app-header";
import { Avatar } from "@/components/ui/avatar";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { AccountActions } from "./account-actions";
import { RoutinesCard } from "./routines-card";
import { LanguageSelect } from "./language-select";
import { SignOutButton } from "./sign-out-button";
import { effectiveTargetFor } from "@/lib/db/profile";
import { localDateFor } from "@/lib/utils";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { toLocale, localizedHref } from "@/lib/i18n/config";
import { createTranslator } from "@/lib/i18n/t";
import { appVersion } from "@/lib/version";

export const dynamic = "force-dynamic";
export const metadata = { title: "Account" };

export default async function AccountPage() {
  const user = await requireUser();
  // Authenticated routes are DB-driven: the saved account locale wins over the cookie
  // and over Accept-Language, so a signed-in user always sees their chosen language.
  const locale = toLocale(user.locale);
  const dict = await getDictionary(locale);
  const t = createTranslator(locale, dict);
  const acc = dict.account;
  const target = await effectiveTargetFor(user.id, localDateFor(new Date(), user.timezone));
  const sessions = await prisma.session.count({ where: { userId: user.id, expires: { gt: new Date() } } });
  const allergies = await prisma.userAllergy.findMany({ where: { userId: user.id }, include: { allergy: true } });
  const waterTracking = user.preferences?.waterTracking ?? true;
  return <><AppHeader name={user.name} image={user.image} /><div className="page-shell">
    <section className="text-center lg:text-left"><div className="relative mx-auto w-fit lg:mx-0"><Avatar name={user.name} src={user.image} className="size-24 text-2xl" /><span className="absolute bottom-0 right-0 grid size-8 place-items-center rounded-full border-2 border-zinc-950 bg-amber-500 text-zinc-950"><UserRound className="size-4" /></span></div><h1 className="mt-3 font-display text-2xl font-extrabold">{user.name ?? acc.defaultName}</h1><p className="text-sm text-zinc-500">{user.email}</p><p className="mt-2 text-[12px] font-bold uppercase tracking-widest text-amber-400">{t("account.memberSince", { year: user.createdAt.getFullYear() })}</p></section>

    <div className="mt-6 grid gap-4 lg:grid-cols-2 lg:items-start">
    <RoutinesCard />
    <AccountActions offlineCache={user.preferences?.offlineCache ?? false} hydrationReminders={user.preferences?.hydrationReminders ?? false} weeklySummary={user.preferences?.weeklySummary ?? false} waterTracking={waterTracking} vapidPublicKey={process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY} />

    <LanguageSelect />

    <Card className="mt-0"><div className="flex items-center justify-between"><div><h2 className="font-display text-base font-bold">{acc.personalInformation}</h2><p className="mt-1 text-xs text-zinc-500">{user.profile ? `${user.profile.goal.replaceAll("_", " ")} · ${user.profile.diet.replaceAll("_", " ")}` : acc.profileIncomplete}</p></div><Button asChild size="sm" variant="outline"><Link href="/onboarding">{dict.common.edit}</Link></Button></div>{user.profile && <div className="mt-3 grid grid-cols-3 gap-2 text-center">{[[acc.age, `${user.profile.age}`], [acc.weight, `${Number(user.profile.weightKg)} kg`], [acc.height, `${Number(user.profile.heightCm)} cm`]].map(([l, v]) => <div key={l} className="rounded-xl bg-zinc-800 p-2"><p className="font-bold text-zinc-100">{v}</p><p className="text-[12px] uppercase text-zinc-500">{l}</p></div>)}</div>}{allergies.length > 0 && <p className="mt-3 text-xs text-red-300">{t("account.avoiding", { list: allergies.map((a) => a.allergy.name).join(", ") })}</p>}</Card>


    <Card className="mt-0"><h2 className="font-display text-base font-bold">{acc.nutritionTargets}</h2>{target ? <div className="mt-2 grid grid-cols-2 gap-2 text-xs text-zinc-400"><p>{acc.calories}: <strong className="text-zinc-200">{target.calories} {dict.common.kcal}</strong></p><p>{acc.protein}: <strong className="text-zinc-200">{Number(target.proteinGrams)} {dict.common.grams}</strong></p><p>{acc.carbs}: <strong className="text-zinc-200">{Number(target.carbsGrams)} {dict.common.grams}</strong></p><p>{acc.fats}: <strong className="text-zinc-200">{Number(target.fatsGrams)} {dict.common.grams}</strong></p>{waterTracking && <p>{acc.water}: <strong className="text-zinc-200">{target.hydrationMl} {dict.common.ml}</strong></p>}</div> : <p className="mt-2 text-xs text-zinc-500">{acc.noTargetSet}</p>}<Button asChild size="sm" variant="outline" className="mt-3"><Link href="/account/targets">{acc.newTargetVersion}</Link></Button></Card>

    <nav className="mt-0 overflow-hidden rounded-lg border border-hairline bg-panel">
      <AccountLink href="/account/sessions" icon={<Shield className="size-4" />} label={acc.privacySessions} copy={t("account.activeSessions", { count: sessions })} />
      <AccountLink href="/account/help" icon={<UserRound className="size-4" />} label={acc.help} copy={acc.helpCopy} />
      <AccountLink href="/diary" icon={<ChevronRight className="size-4" />} label={acc.foodDiary} copy={acc.foodDiaryCopy} />
      <AccountLink href="/diary/history?bookmarked=true" icon={<ChevronRight className="size-4" />} label={acc.savedFoods} copy={acc.savedFoodsCopy} />
      {/* A JSON file download, not a page navigation — <Link> would not stream the file. */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a href="/api/account/export" className="flex min-h-14 items-center gap-3 border-b border-zinc-800 px-4"><Download className="size-4 text-zinc-400" /><span className="flex-1"><span className="block text-sm font-semibold">{acc.exportData}</span><span className="block text-[13px] text-zinc-500">{acc.exportDataCopy}</span></span><ChevronRight className="size-4 text-zinc-600" /></a>
    </nav>
    <SignOutButton />
    <p className="mt-1 text-center text-[12px] text-zinc-600 lg:col-span-2">NutriLens v{appVersion} · {locale === "zh-TW" ? "繁體中文" : "English"} · <Link href={localizedHref("/privacy", locale)} className="underline">{dict.marketing.privacy}</Link> · <Link href={localizedHref("/terms", locale)} className="underline">{dict.marketing.terms}</Link></p>
    </div>
  </div></>;
}

function AccountLink({ href, icon, label, copy }: { href: string; icon: React.ReactNode; label: string; copy: string }) {
  return <Link href={href} className="flex min-h-14 items-center gap-3 border-b border-zinc-800 px-4 last:border-0">{icon}<span className="flex-1"><span className="block text-sm font-semibold">{label}</span><span className="block text-[13px] text-zinc-500">{copy}</span></span><ChevronRight className="size-4 text-zinc-600" /></Link>;
}
