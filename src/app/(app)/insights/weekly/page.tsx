import Link from "next/link";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Droplets,
  Flame,
  Minus,
  Scale,
  TrendingDown,
  TrendingUp,
  Utensils,
} from "lucide-react";
import { requireUser } from "@/lib/auth/require-user";
import { getWeekReport } from "@/lib/weekly/queries";
import { differenceTone } from "@/lib/weekly/summary";
import { formatWeekRange, weekStartFor } from "@/lib/weekly/week";
import { AppHeader } from "@/components/navigation/app-header";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/misc";
import { WeekChart } from "@/components/weekly/week-chart";
import { formatNumber, localDateFor } from "@/lib/utils";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { toLocale } from "@/lib/i18n/config";
import { createTranslator } from "@/lib/i18n/t";
import { dateSchema } from "@/lib/validations";

export const metadata = { title: "Weekly report" };
export const dynamic = "force-dynamic";

const toneClass = {
  under: "text-emerald-400",
  over: "text-red-400",
  even: "text-zinc-300",
  unknown: "text-zinc-500",
} as const;

export default async function WeeklyInsightPage({
  searchParams,
}: {
  searchParams: Promise<{ start?: string }>;
}) {
  const user = await requireUser();
  const locale = toLocale(user.locale);
  const dict = await getDictionary(locale);
  const t = createTranslator(locale, dict);
  const w = dict.weekly;
  const i = dict.insights;

  const today = localDateFor(new Date(), user.timezone);
  const showWater = user.preferences?.waterTracking ?? true;
  const requested = (await searchParams).start;
  const parsed = requested ? dateSchema.safeParse(requested) : null;
  const start = parsed?.success
    ? weekStartFor(parsed.data)
    : weekStartFor(today);
  const report = await getWeekReport(user.id, start, locale, today, showWater);
  const tone = differenceTone(report.totals.difference);
  const differenceLabel = {
    under: w.differenceUnder,
    over: w.differenceOver,
    even: w.differenceEven,
    unknown: w.differenceUnknown,
  }[tone];
  const range = formatWeekRange(start, locale);
  const chartLabels = {
    calories: w.calories,
    target: w.targetLine,
    partial: w.partial,
    noTarget: w.noTargetForWeek,
  };

  return (
    <>
      <AppHeader name={user.name} image={user.image} />
      <div className="page-shell pt-0 lg:pt-8">
        <div className="mt-5 flex items-center justify-between gap-2 rounded-2xl border border-zinc-800 bg-zinc-900 p-2">
          <Link
            href={`/insights/weekly?start=${report.previousWeek}`}
            aria-label={w.previousWeek}
            className="grid size-10 place-items-center rounded-lg text-zinc-400 hover:text-zinc-200"
          >
            <ChevronLeft className="size-4" />
          </Link>
          <Link
            href="/insights/weekly/history"
            className="inline-flex min-h-10 items-center gap-2 rounded-lg px-3 text-sm font-bold tabular hover:text-amber-400"
          >
            <CalendarDays className="size-4 text-amber-400" />
            <span>{range}</span>
            {report.atCurrentWeek ? (
              <Badge className="bg-amber-500/10 text-amber-300">
                {w.currentWeek}
              </Badge>
            ) : null}
          </Link>
          <Link
            href={`/insights/weekly?start=${report.nextWeek}`}
            aria-label={w.nextWeek}
            aria-disabled={report.atCurrentWeek}
            tabIndex={report.atCurrentWeek ? -1 : undefined}
            className={
              report.atCurrentWeek
                ? "pointer-events-none grid size-10 place-items-center rounded-lg text-zinc-700"
                : "grid size-10 place-items-center rounded-lg text-zinc-400 hover:text-zinc-200"
            }
          >
            <ChevronRight className="size-4" />
          </Link>
        </div>

        <Card className="mt-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-base font-bold">{range}</h2>
            <span className="inline-flex items-center gap-1.5 text-[12px] text-violet-300">
              <span className="h-0.5 w-4 rounded bg-violet-400" aria-hidden />
              {w.targetLine}
            </span>
          </div>
          <WeekChart
            days={report.days}
            locale={locale}
            className="mt-3 mx-auto max-w-2xl"
            labels={chartLabels}
          />
          {report.totals.partial && (
            <p className="mt-2 text-[12px] text-amber-500/90">
              {w.partialNote}
            </p>
          )}
        </Card>

        <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          <Card>
            <Flame className="size-5 text-amber-400" />
            <p className="mt-3 text-[12px] uppercase tracking-widest text-zinc-500">
              {w.totalCalories}
            </p>
            <p className="font-display text-2xl font-extrabold tabular">
              {formatNumber(report.totals.calories, 0, locale)}
              <span className="text-sm font-medium text-zinc-500">
                {" "}
                {dict.common.kcal}
              </span>
            </p>
            {report.totals.partial && (
              <p className="mt-1 text-[12px] text-amber-500/90">
                {w.partialShort}
              </p>
            )}
          </Card>
          <Card>
            {tone === "under" && <TrendingDown className={`size-5 ${toneClass[tone]}`} />}
            {tone === "over" && <TrendingUp className={`size-5 ${toneClass[tone]}`} />}
            {tone === "even" && <Minus className={`size-5 ${toneClass[tone]}`} />}
            {tone === "unknown" && <Scale className={`size-5 ${toneClass[tone]}`} />}
            <p className="mt-3 text-[12px] uppercase tracking-widest text-zinc-500">
              {w.calorieDifference}
            </p>
            <p
              className={`mt-3 font-display text-2xl font-extrabold tabular ${toneClass[tone]}`}
            >
              {report.totals.difference === null
                ? "—"
                : `${report.totals.difference > 0 ? "+" : ""}${formatNumber(Math.round(report.totals.difference), 0, locale)}`}
              {report.totals.difference !== null && (
                <span className="text-sm font-medium text-zinc-500">
                  {" "}
                  {dict.common.kcal}
                </span>
              )}
            </p>
            <p className={`mt-1 text-[13px] font-semibold ${toneClass[tone]}`}>
              {report.totals.difference === null
                ? w.differenceUnknown
                : differenceLabel}
            </p>
            {report.totals.difference === null ? (
              <p className="mt-1 text-[12px] text-zinc-600">{w.noLoggedDays}</p>
            ) : (
              <>
                <p className="mt-1 text-[12px] text-zinc-600">
                  {t("weekly.comparedDays", {
                    logged: report.totals.loggedDays,
                    target: formatNumber(report.totals.target, 0, locale),
                  })}
                </p>
                {report.totals.unknownDays > 0 && (
                  <p className="mt-1 text-[12px] text-amber-500/90">
                    {t("weekly.unknownDaysNote", {
                      count: report.totals.unknownDays,
                    })}
                  </p>
                )}
              </>
            )}
          </Card>

          <Card>
            <Utensils className="size-5 text-emerald-400" />
            <p className="mt-3 text-[12px] uppercase tracking-widest text-zinc-500">
              {i.loggedDays}
            </p>
            <p className="font-display text-3xl font-extrabold tabular">
              {report.metrics.loggedDays}
              <span className="text-sm text-zinc-500"> {i.ofSeven}</span>
            </p>
          </Card>
          <Card>
            <Flame className="size-5 text-amber-400" />
            <p className="mt-3 text-[12px] uppercase tracking-widest text-zinc-500">
              {i.averageOnLoggedDays}
            </p>
            <p className="font-display text-3xl font-extrabold tabular">
              {formatNumber(report.metrics.averageCalories, 0, locale)}
              <span className="text-sm text-zinc-500"> {dict.common.kcal}</span>
            </p>
          </Card>
          {showWater && (
            <Card>
              <Droplets className="size-5 text-cyan-400" />
              <p className="mt-3 text-[12px] uppercase tracking-widest text-zinc-500">
                {i.waterLogged}
              </p>
              <p className="font-display text-3xl font-extrabold tabular">
                {report.metrics.hydrationMl === null
                  ? "—"
                  : (report.metrics.hydrationMl / 1000).toFixed(2)}
                <span className="text-sm text-zinc-500">
                  {" "}
                  {dict.common.liters}
                </span>
              </p>
            </Card>
          )}
          <Card>
            <Utensils className="size-5 text-violet-400" />
            <p className="mt-3 text-[12px] uppercase tracking-widest text-zinc-500">
              {i.proteinLogged}
            </p>
            <p className="font-display text-3xl font-extrabold tabular">
              {formatNumber(report.metrics.totalProtein, 0, locale)}
              <span className="text-sm text-zinc-500">
                {" "}
                {dict.common.grams}
              </span>
            </p>
          </Card>
        </div>
        <div className="mt-4 grid gap-4 md:grid-cols-2 md:items-start">
        <Card className={report.metrics.topFoods.length > 0 ? "mt-0" : "mt-0 md:col-span-2"}>
          <h2 className="font-display text-lg font-bold">
            {i.whatRecordsShow}
          </h2>
          <p className="mt-2 text-sm leading-6 text-zinc-400">
            {report.narrative}
          </p>
          <p className="mt-4 text-[12px] text-zinc-600">{i.disclaimer}</p>
        </Card>
        {report.metrics.topFoods.length > 0 && (
          <Card className="mt-0">
            <h2 className="font-display text-lg font-bold">
              {i.mostLoggedFoods}
            </h2>
            <ol className="mt-3 space-y-2">
              {report.metrics.topFoods.map((food) => (
                <li key={food.name} className="flex justify-between text-sm">
                  <span className="text-zinc-300">{food.name}</span>
                  <span className="text-zinc-500">{food.count}×</span>
                </li>
              ))}
            </ol>
          </Card>
        )}
        </div>
      </div>
    </>
  );
}
