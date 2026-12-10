import Link from "next/link";
import { ArrowLeft, Droplets, Flame, Utensils } from "lucide-react";
import { requireUser } from "@/lib/auth/require-user";
import { getWeeklyInsight } from "@/lib/diary/queries";
import { localDateFor, formatNumber } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { toLocale } from "@/lib/i18n/config";
import { createTranslator } from "@/lib/i18n/t";

export const metadata = { title: "Weekly insight" };

export default async function WeeklyInsightPage() {
  const user = await requireUser();
  const locale = toLocale(user.locale);
  const dict = await getDictionary(locale);
  const t = createTranslator(locale, dict);
  const i = dict.insights;
  const today = new Date(`${localDateFor(new Date(), user.timezone)}T00:00:00Z`);
  today.setUTCDate(today.getUTCDate() - ((today.getUTCDay() + 6) % 7));
  const insight = await getWeeklyInsight(user.id, today.toISOString().slice(0, 10), locale);
  return <div className="page-shell"><Link href="/home" className="inline-flex min-h-11 items-center gap-2 text-xs text-zinc-400"><ArrowLeft className="size-4" />{i.backHome}</Link><h1 className="font-display text-3xl font-extrabold tracking-tight">{i.title}</h1><p className="mt-1 text-sm text-zinc-400">{t("insights.weekStarting", { date: insight.start })}</p>
    <div className="mt-5 grid grid-cols-2 gap-3">
      <Card><Utensils className="size-5 text-emerald-400" /><p className="mt-3 text-[10px] uppercase tracking-widest text-zinc-500">{i.loggedDays}</p><p className="font-display text-3xl font-extrabold tabular">{insight.metrics.loggedDays}<span className="text-sm text-zinc-500"> {i.ofSeven}</span></p></Card>
      <Card><Flame className="size-5 text-amber-400" /><p className="mt-3 text-[10px] uppercase tracking-widest text-zinc-500">{i.averageOnLoggedDays}</p><p className="font-display text-3xl font-extrabold tabular">{formatNumber(insight.metrics.averageCalories, 0, locale)}<span className="text-sm text-zinc-500"> {dict.common.kcal}</span></p></Card>
      <Card><Droplets className="size-5 text-cyan-400" /><p className="mt-3 text-[10px] uppercase tracking-widest text-zinc-500">{i.waterLogged}</p><p className="font-display text-3xl font-extrabold tabular">{insight.metrics.hydrationMl === null ? "—" : (insight.metrics.hydrationMl / 1000).toFixed(2)}<span className="text-sm text-zinc-500"> {dict.common.liters}</span></p></Card>
      <Card><Utensils className="size-5 text-violet-400" /><p className="mt-3 text-[10px] uppercase tracking-widest text-zinc-500">{i.proteinLogged}</p><p className="font-display text-3xl font-extrabold tabular">{formatNumber(insight.metrics.totalProtein, 0, locale)}<span className="text-sm text-zinc-500"> {dict.common.grams}</span></p></Card>
    </div>
    <Card className="mt-4"><h2 className="font-display text-lg font-bold">{i.whatRecordsShow}</h2><p className="mt-2 text-sm leading-6 text-zinc-400">{insight.narrative}</p><p className="mt-4 text-[10px] text-zinc-600">{i.disclaimer}</p></Card>
    {insight.metrics.topFoods.length > 0 && <Card className="mt-4"><h2 className="font-display text-lg font-bold">{i.mostLoggedFoods}</h2><ol className="mt-3 space-y-2">{insight.metrics.topFoods.map((food) => <li key={food.name} className="flex justify-between text-sm"><span className="text-zinc-300">{food.name}</span><span className="text-zinc-500">{food.count}×</span></li>)}</ol></Card>}
  </div>;
}
