import Link from "next/link";
import { History } from "lucide-react";
import { requireUser } from "@/lib/auth/require-user";
import { getDashboard } from "@/lib/diary/queries";
import { AppHeader } from "@/components/navigation/app-header";
import { Badge, EmptyState } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { formatNumber, localDateFor } from "@/lib/utils";
import { EntryCard } from "./entry-card";
import { AttentionCards } from "./attention-cards";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { toLocale } from "@/lib/i18n/config";
import { createTranslator } from "@/lib/i18n/t";
import { mealLabel } from "@/lib/i18n/labels";
import { MEAL_VALUES } from "@/lib/diary/edit";

export const metadata = { title: "Food diary" };
export const dynamic = "force-dynamic";

export default async function DiaryPage({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  const user = await requireUser();
  const locale = toLocale(user.locale);
  const dict = await getDictionary(locale);
  const t = createTranslator(locale, dict);
  const d = dict.diary;
  const requested = (await searchParams).date;
  const today = localDateFor(new Date(), user.timezone);
  const date = requested && /^\d{4}-\d{2}-\d{2}$/.test(requested) ? requested : today;
  const dashboard = await getDashboard(user.id, user.timezone, locale, date);
  const showWater = user.preferences?.waterTracking ?? true;
  const previous = new Date(`${date}T00:00:00Z`); previous.setUTCDate(previous.getUTCDate() - 1);
  const next = new Date(`${date}T00:00:00Z`); next.setUTCDate(next.getUTCDate() + 1);
  return <><AppHeader name={user.name} image={user.image} /><div className="page-shell">
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0"><h1 className="font-display text-3xl font-extrabold tracking-tight">{d.title}</h1><p className="mt-1 text-sm text-zinc-400">{d.copy}</p></div>
      <div className="flex shrink-0 gap-2">
        <Button asChild size="sm" variant="outline"><Link href="/diary/history" aria-label={d.history}><History className="size-4" /></Link></Button>
        <Button asChild size="sm"><Link href="/diary/new">{d.addFood}</Link></Button>
      </div>
    </div>
    <div className="mt-5 flex items-center justify-between rounded-2xl border border-zinc-800 bg-zinc-900 p-2"><Link href={`/diary?date=${previous.toISOString().slice(0, 10)}`} className="min-h-11 rounded-lg px-3 py-3 text-xs text-zinc-400">{d.previous}</Link><span className="text-sm font-bold tabular">{date}</span><Link href={`/diary?date=${next.toISOString().slice(0, 10)}`} className="min-h-11 rounded-lg px-3 py-3 text-xs text-zinc-400">{d.next}</Link></div>
    <div className={`mt-4 grid gap-3 ${showWater ? "grid-cols-2" : "grid-cols-1"}`}><div className="rounded-2xl bg-zinc-900 p-4"><p className="text-[10px] uppercase tracking-widest text-zinc-500">{d.calories}</p><p className="mt-1 font-display text-2xl font-bold tabular">{formatNumber(dashboard.totals.calories, 0, locale)}</p><p className="text-[10px] text-zinc-500">{t("diary.ofTarget", { amount: formatNumber(dashboard.target?.calories, 0, locale) })}</p></div>{showWater && <div className="rounded-2xl bg-zinc-900 p-4"><p className="text-[10px] uppercase tracking-widest text-zinc-500">{d.hydration}</p><p className="mt-1 font-display text-2xl font-bold tabular text-cyan-300">{(dashboard.hydrationMl / 1000).toFixed(2)} {dict.common.liters}</p><p className="text-[10px] text-zinc-500">{t("diary.ofWater", { amount: dashboard.target ? (dashboard.target.hydrationMl / 1000).toFixed(2) : "—" })}</p></div>}</div>
    <AttentionCards scans={dashboard.attention} timezone={user.timezone} />
    <div className="xl:grid xl:grid-cols-2 xl:items-start xl:gap-x-4">
      {MEAL_VALUES.map((meal) => {
        const rows = dashboard.logs.filter((entry) => entry.meal === meal);
        if (!rows.length) return null;
        return <section key={meal} className="mt-6"><h2 className="mb-2 font-display text-lg font-bold">{mealLabel(meal, t)}</h2><div className="space-y-2">{rows.map((entry) => <EntryCard key={entry.id} entry={entry} timezone={user.timezone} locale={locale} />)}</div></section>;
      })}
    </div>
    {!dashboard.logs.length && !dashboard.attention.length && <div className="mt-5"><EmptyState title={d.emptyTitle} description={d.emptyCopy} action={<Button asChild><Link href="/scanner">{dict.home.scanFood}</Link></Button>} /></div>}
    {showWater && dashboard.water.length > 0 && <section className="mt-6 xl:max-w-2xl"><h2 className="mb-2 font-display text-lg font-bold">{d.waterEntries}</h2><div className="space-y-2">{dashboard.water.map((water) => <div key={water.id} className="flex items-center justify-between rounded-xl bg-zinc-900 p-3"><span className="text-sm text-zinc-300">{water.amountMl} {dict.common.ml}</span><Badge className="text-cyan-300">{d.logged}</Badge></div>)}</div></section>}
    <p className="mt-6 text-center text-[10px] text-zinc-600">{d.autoLoggedNote}</p>
  </div></>;
}
