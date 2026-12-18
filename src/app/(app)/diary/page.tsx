import Link from "next/link";
import { History } from "lucide-react";
import { requireUser } from "@/lib/auth/require-user";
import { getDashboard } from "@/lib/diary/queries";
import { AppHeader } from "@/components/navigation/app-header";
import { Badge, EmptyState, Progress } from "@/components/ui/misc";
import { NutriScoreBadge } from "@/components/ui/nutri-score";
import { overallNutriScore } from "@/lib/nutrition/nutri-score";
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
  const overallRating = overallNutriScore(dashboard.logs.map((entry) => entry.rating));
  const showWater = user.preferences?.waterTracking ?? true;
  const previous = new Date(`${date}T00:00:00Z`); previous.setUTCDate(previous.getUTCDate() - 1);
  const next = new Date(`${date}T00:00:00Z`); next.setUTCDate(next.getUTCDate() + 1);
  const caloriePercent = dashboard.target && dashboard.totals.calories !== null ? (dashboard.totals.calories / dashboard.target.calories) * 100 : 0;
  const hydrationTarget = dashboard.target?.hydrationMl ?? null;
  const hydrationPercent = hydrationTarget ? (dashboard.hydrationMl / hydrationTarget) * 100 : 0;
  const macros = [
    { label: t("account.protein"), value: dashboard.totals.proteinGrams, target: dashboard.target?.proteinGrams ?? null, color: "bg-orange-500" },
    { label: t("account.carbs"), value: dashboard.totals.carbsGrams, target: dashboard.target?.carbsGrams ?? null, color: "bg-sky-400" },
    { label: t("account.fats"), value: dashboard.totals.fatsGrams, target: dashboard.target?.fatsGrams ?? null, color: "bg-yellow-400" },
  ];
  return <><AppHeader name={user.name} image={user.image} context={date} /><div className="page-shell">
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0"><h1 className="font-display text-3xl font-extrabold tracking-tight">{d.title}</h1><p className="mt-1 text-sm text-subtle">{d.copy}</p></div>
      <div className="flex shrink-0 gap-2">
        <Button asChild size="sm" variant="outline"><Link href="/diary/history" aria-label={d.history}><History className="size-4" /></Link></Button>
        <Button asChild size="sm"><Link href="/diary/new">{d.addFood}</Link></Button>
      </div>
    </div>
    <div className="mt-5 flex items-center justify-between rounded-lg border border-hairline bg-panel p-1"><Link href={`/diary?date=${previous.toISOString().slice(0, 10)}`} className="min-h-10 rounded-md px-3 py-2.5 text-[12px] uppercase tracking-wider text-subtle hover:text-ink">{d.previous}</Link><span className="flex items-center gap-2"><span className="text-sm font-semibold tabular-nums text-ink">{date}</span>{overallRating && <NutriScoreBadge rating={overallRating} className="h-5 min-w-6 px-1.5 text-[11px]" />}</span><Link href={`/diary?date=${next.toISOString().slice(0, 10)}`} className="min-h-10 rounded-md px-3 py-2.5 text-[12px] uppercase tracking-wider text-subtle hover:text-ink">{d.next}</Link></div>
    <div className={`mt-4 grid grid-cols-6 gap-3 ${showWater ? "sm:grid-cols-5" : "sm:grid-cols-4"}`}>
      <div className={`min-w-0 rounded-lg border border-hairline bg-panel p-2.5 sm:col-span-1 sm:p-4 ${showWater ? "col-span-3" : "col-span-6"}`}>
        <p className="text-[12px] uppercase tracking-[0.16em] text-faint">{d.calories}</p>
        <p className="mt-1 truncate text-lg font-semibold tabular-nums text-ink sm:text-2xl">{formatNumber(dashboard.totals.calories, 0, locale)}</p>
        <p className="mt-0.5 text-[12px] tabular-nums text-faint">{t("diary.ofTarget", { amount: formatNumber(dashboard.target?.calories, 0, locale) })}</p>
        <Progress className="mt-2 h-1" value={caloriePercent} />
      </div>
      {showWater && <div className="col-span-3 min-w-0 rounded-lg border border-hairline bg-panel p-2.5 sm:col-span-1 sm:p-4">
        <p className="text-[12px] uppercase tracking-[0.16em] text-faint">{d.hydration}</p>
        <p className="mt-1 truncate text-lg font-semibold tabular-nums text-recovery sm:text-2xl">{(dashboard.hydrationMl / 1000).toFixed(2)} {dict.common.liters}</p>
        <p className="mt-0.5 text-[12px] tabular-nums text-faint">{t("diary.ofWater", { amount: hydrationTarget ? (hydrationTarget / 1000).toFixed(2) : "—" })}</p>
        <Progress className="mt-2 h-1" value={hydrationPercent} indicatorClassName="bg-recovery" />
      </div>}
      {macros.map((macro) => {
        const percent = macro.value !== null && macro.target ? (macro.value / macro.target) * 100 : 0;
        return <div key={macro.label} className="col-span-2 min-w-0 rounded-lg border border-hairline bg-panel p-2.5 sm:col-span-1 sm:p-4">
          <p className="text-[12px] uppercase tracking-[0.16em] text-faint">{macro.label}</p>
          <p className="mt-1 truncate text-lg font-semibold tabular-nums text-ink sm:text-2xl">{formatNumber(macro.value, 1, locale)}{dict.common.grams}</p>
          <p className="mt-0.5 text-[12px] tabular-nums text-faint">/ {macro.target !== null ? `${formatNumber(macro.target, 0, locale)}${dict.common.grams}` : "—"}</p>
          <Progress className="mt-2 h-1" value={percent} indicatorClassName={macro.color} />
        </div>;
      })}
    </div>
    <AttentionCards scans={dashboard.attention} timezone={user.timezone} />
    <div className="xl:grid xl:grid-cols-2 xl:items-start xl:gap-x-4">
      {MEAL_VALUES.map((meal) => {
        const rows = dashboard.logs.filter((entry) => entry.meal === meal);
        if (!rows.length) return null;
        return <section key={meal} className="mt-6"><h2 className="mb-2 flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.18em] text-subtle"><span className="h-px w-3 bg-accent" aria-hidden />{mealLabel(meal, t)}<span className="text-faint">({rows.length})</span></h2><div className="space-y-2">{rows.map((entry) => <EntryCard key={entry.id} entry={entry} timezone={user.timezone} locale={locale} />)}</div></section>;
      })}
    </div>
    {!dashboard.logs.length && !dashboard.attention.length && <div className="mt-5"><EmptyState title={d.emptyTitle} description={d.emptyCopy} action={<Button asChild><Link href="/scanner">{dict.home.scanFood}</Link></Button>} /></div>}
    {showWater && dashboard.water.length > 0 && <section className="mt-6 xl:max-w-2xl"><h2 className="mb-2 flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.18em] text-subtle"><span className="h-px w-3 bg-recovery" aria-hidden />{d.waterEntries}<span className="text-faint">({dashboard.water.length})</span></h2><div className="space-y-2">{dashboard.water.map((water) => <div key={water.id} className="flex items-center justify-between rounded-lg border border-hairline bg-panel p-3"><span className="text-sm tabular-nums text-ink">{water.amountMl} {dict.common.ml}</span><Badge className="border-recovery/30 bg-recovery/10 text-recovery">{d.logged}</Badge></div>)}</div></section>}
    <p className="mt-6 text-center text-[12px] text-faint">{d.autoLoggedNote}</p>
  </div></>;
}
