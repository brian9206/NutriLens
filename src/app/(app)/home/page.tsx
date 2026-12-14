import Link from "next/link";
import { Camera, Plus } from "lucide-react";
import { requireUser } from "@/lib/auth/require-user";
import { getDashboard, getWeeklyInsight } from "@/lib/diary/queries";
import { AppHeader } from "@/components/navigation/app-header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/misc";
import { localDateFor } from "@/lib/utils";
import { weekStartFor } from "@/lib/weekly/week";
import { IntakeCard, MacroCard } from "./dashboard-cards";
import { OfflineSnapshotWriter } from "@/components/offline-snapshot";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { toLocale } from "@/lib/i18n/config";
import { createTranslator } from "@/lib/i18n/t";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const user = await requireUser();
  const locale = toLocale(user.locale);
  const dict = await getDictionary(locale);
  const t = createTranslator(locale, dict);
  const home = dict.home;
  const today = localDateFor(new Date(), user.timezone);
  const showWater = user.preferences?.waterTracking ?? true;
  const dashboard = await getDashboard(user.id, user.timezone, locale, today);
  const insight = await getWeeklyInsight(user.id, weekStartFor(today), locale, showWater);
  const hour = Number(new Intl.DateTimeFormat("en-US", { hour: "numeric", hour12: false, timeZone: user.timezone }).format(new Date()));
  const greeting = hour < 12 ? home.goodMorning : hour < 17 ? home.goodAfternoon : home.goodEvening;
  const target = dashboard.target;
  const percent = target && dashboard.totals.calories !== null ? (dashboard.totals.calories / target.calories) * 100 : null;

  return <>
    <AppHeader name={user.name} image={user.image} />
    <div className="page-shell">
      <OfflineSnapshotWriter enabled={Boolean(user.preferences?.offlineCache)} data={{ date: dashboard.date, calories: dashboard.totals.calories, target: target?.calories ?? null, hydrationMl: dashboard.hydrationMl, waterTracking: showWater, savedAt: "" }} />
      <section className="animate-fade-up lg:max-w-3xl">
        <p className="font-display text-3xl font-extrabold leading-tight tracking-tight md:text-4xl">{greeting},<br /><span className="italic text-amber-400">{user.name?.split(" ")[0] ?? home.greetingFallback}.</span></p>
        <p className="mt-2 text-sm text-zinc-400">{percent === null ? home.logFoodToStart : t("home.percentOfTarget", { percent: Math.round(percent) })}</p>
      </section>
      <div className="mt-5 grid items-stretch gap-4 md:grid-cols-2 lg:grid-cols-12">
        <div className="lg:col-span-7"><IntakeCard className="mt-0 h-full" totals={dashboard.totals} target={target} hydrationMl={dashboard.hydrationMl} date={dashboard.date} incomplete={dashboard.incomplete} showWater={showWater} locale={locale} /></div>
        <div className="lg:col-span-5"><MacroCard className="mt-0 h-full" totals={dashboard.totals} target={target} locale={locale} /></div>
      </div>
      <div className="mt-5 grid gap-5 md:grid-cols-2">
        <div className="grid grid-cols-2 gap-3">
          <Button asChild size="lg" className="h-auto min-h-16 justify-start py-3"><Link href="/scanner"><Camera className="size-5" /><span className="text-left">{home.scanFood}</span></Link></Button>
          <Button asChild size="lg" variant="secondary" className="h-auto min-h-16 justify-start py-3"><Link href="/diary"><Plus className="size-5" /><span className="text-left">{home.foodDiary}</span></Link></Button>
        </div>
        <section>
          <div className="mb-3 flex items-center justify-between"><h2 className="font-display text-lg font-bold">{home.todaySoFar}</h2><Link href="/diary" className="text-xs font-semibold text-amber-400">{home.openDiary}</Link></div>
          <Link href="/diary" className="flex items-center justify-between rounded-2xl border border-zinc-800 bg-zinc-900 p-4"><span className="text-sm text-zinc-300">{t("home.loggedCount", { count: dashboard.logs.length })}</span><Badge className="bg-amber-500/10 text-amber-300">{home.foodDiary}</Badge></Link>
        </section>
      </div>
      <Link href="/insights/weekly" className="mt-6 block overflow-hidden rounded-2xl border border-violet-500/20 bg-gradient-to-br from-violet-500/15 to-zinc-900 p-5 md:p-6"><Badge className="bg-violet-500/15 text-violet-300">{home.weeklyInsight}</Badge><h2 className="mt-3 font-display text-xl font-extrabold">{home.weeklyInsightTitle}</h2><p className="mt-2 max-w-4xl text-xs leading-5 text-zinc-400">{insight.narrative}</p></Link>
      <p className="mt-6 text-center text-[10px] text-zinc-600">{home.aiDisclaimer}</p>
    </div>
  </>;
}
