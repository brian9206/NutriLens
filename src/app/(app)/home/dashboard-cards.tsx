import { Droplets, Flame } from "lucide-react";
import { Card, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/misc";
import { cn, formatNumber } from "@/lib/utils";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { createTranslator } from "@/lib/i18n/t";
import type { Locale } from "@/lib/i18n/config";
import { AddWater } from "./add-water";

type Target = { calories: number; proteinGrams: number; carbsGrams: number; fatsGrams: number; hydrationMl: number } | null;
type Totals = { calories: number | null; proteinGrams: number | null; carbsGrams: number | null; fatsGrams: number | null };

export async function IntakeCard({ totals, target, hydrationMl, date, incomplete, showWater, locale, className }: { totals: Totals; target: Target; hydrationMl: number; date: string; incomplete: boolean; showWater: boolean; locale: Locale; className?: string }) {
  const dict = await getDictionary(locale);
  const t = createTranslator(locale, dict);
  const home = dict.home;
  const percent = target && totals.calories !== null ? (totals.calories / target.calories) * 100 : null;
  const remaining = target && totals.calories !== null ? target.calories - totals.calories : null;
  return <Card className={cn("mt-5 animate-fade-up", className)}>
    <div className="flex items-start justify-between">
      <div><p className="text-[10px] font-bold uppercase tracking-[0.16em] text-zinc-500">{home.dailyIntake}</p><p className="mt-2 font-display text-4xl font-extrabold tracking-tight tabular">{formatNumber(totals.calories, 0, locale)} <span className="text-sm font-medium text-zinc-400">{dict.common.kcal}</span></p><p className="mt-1 text-xs text-zinc-400">{remaining === null ? home.addTargetInAccount : t("home.remainingKcal", { amount: formatNumber(remaining, 0, locale) })}{incomplete ? ` · ${home.partialData}` : ""}</p></div>
      {showWater && <div className="rounded-2xl bg-cyan-500/10 p-3 text-center"><Droplets className="mx-auto size-5 text-cyan-400" /><p className="mt-1 font-display text-base font-bold tabular text-cyan-300">{(hydrationMl / 1000).toFixed(2)} {dict.common.liters}</p><p className="text-[9px] font-bold uppercase tracking-wider text-cyan-600">{home.hydration}</p></div>}
    </div>
    <Progress className="mt-5" value={percent ?? 0} />
    <div className="mt-3 flex items-center justify-between text-[11px] text-zinc-500"><span>{home.target} {target ? `${formatNumber(target.calories, 0, locale)} ${dict.common.kcal}` : home.targetNotSet}</span><span>{date}</span></div>
    {showWater && <AddWater date={date} target={target?.hydrationMl ?? null} />}
  </Card>;
}

export async function MacroCard({ totals, target, locale, className }: { totals: Totals; target: Target; locale: Locale; className?: string }) {
  const dict = await getDictionary(locale);
  const home = dict.home;
  return <Card className={cn("mt-4 animate-fade-up", className)}><div className="flex items-start justify-between"><div><CardTitle>{home.macronutrients}</CardTitle><p className="mt-1 text-xs text-zinc-400">{home.knownTotals}</p></div><Flame className="size-5 text-amber-400" /></div><div className="mt-4 space-y-4"><Macro label={dict.account.protein} value={totals.proteinGrams} target={target?.proteinGrams} color="bg-emerald-500" locale={locale} /><div className="grid grid-cols-2 gap-4"><Macro label={dict.account.carbs} value={totals.carbsGrams} target={target?.carbsGrams} color="bg-cyan-500" locale={locale} /><Macro label={dict.account.fats} value={totals.fatsGrams} target={target?.fatsGrams} color="bg-amber-500" locale={locale} /></div></div></Card>;
}

async function Macro({ label, value, target, color, locale }: { label: string; value: number | null; target?: number; color: string; locale: Locale }) {
  const dict = await getDictionary(locale);
  const home = dict.home;
  const progress = value !== null && target ? (value / target) * 100 : 0;
  return <div><div className="mb-1.5 flex justify-between text-[10px] font-bold uppercase tracking-wider"><span className="text-zinc-500">{label}</span><span className="tabular text-zinc-300">{formatNumber(value, 1, locale)} / {formatNumber(target, 0, locale)}{dict.common.grams}</span></div><Progress value={progress} indicatorClassName={color} /><p className="mt-1 text-[10px] text-zinc-600">{target ? createTranslator(locale, dict)("home.percentOfTargetShort", { percent: Math.round(progress) }) : home.noTarget}</p></div>;
}
