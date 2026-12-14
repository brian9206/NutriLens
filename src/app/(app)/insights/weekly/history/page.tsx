import Link from "next/link";
import { ArrowLeft, ChevronRight } from "lucide-react";
import { requireUser } from "@/lib/auth/require-user";
import { getWeekHistory } from "@/lib/weekly/queries";
import { differenceTone } from "@/lib/weekly/summary";
import { formatWeekRange } from "@/lib/weekly/week";
import { AppHeader } from "@/components/navigation/app-header";
import { EmptyState } from "@/components/ui/misc";
import { WeekChart } from "@/components/weekly/week-chart";
import { formatNumber, localDateFor } from "@/lib/utils";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { toLocale } from "@/lib/i18n/config";
import { createTranslator } from "@/lib/i18n/t";

export const metadata = { title: "Week history" };
export const dynamic = "force-dynamic";

const toneClass = { under: "text-emerald-400", over: "text-red-400", even: "text-zinc-400", unknown: "text-zinc-500" } as const;

export default async function WeekHistoryPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const user = await requireUser();
  const locale = toLocale(user.locale);
  const dict = await getDictionary(locale);
  const t = createTranslator(locale, dict);
  const w = dict.weekly;

  const raw = Number((await searchParams).page);
  const page = Number.isInteger(raw) && raw > 0 ? raw : 0;
  const history = await getWeekHistory(user.id, localDateFor(new Date(), user.timezone), page);
  const chartLabels = { calories: w.calories, target: w.targetLine, partial: w.partial, noTarget: w.noTargetForWeek };

  return <>
    <AppHeader name={user.name} image={user.image} />
    <div className="page-shell">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-display text-3xl font-extrabold tracking-tight">{w.historyTitle}</h1>
          <p className="mt-1 text-sm text-zinc-400">{w.historyCopy}</p>
        </div>
        <Link href="/insights/weekly" className="inline-flex min-h-11 shrink-0 items-center gap-1 text-xs text-zinc-400">
          <ArrowLeft className="size-4" />{w.backToWeek}
        </Link>
      </div>

      <div className="mt-5 grid gap-2 xl:grid-cols-2">
        {history.weeks.map((week, index) => {
          const current = page === 0 && index === 0;
          const tone = differenceTone(week.totals.difference);
          return (
            <Link
              key={week.start}
              href={current ? "/insights/weekly" : `/insights/weekly?start=${week.start}`}
              className="flex items-center gap-3 rounded-2xl border border-zinc-800 bg-zinc-900 p-3 hover:border-zinc-700"
            >
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-zinc-300">{formatWeekRange(week.start, locale)}</p>
                <p className={`mt-1 text-sm font-bold tabular ${toneClass[tone]}`}>
                  {week.totals.target === null
                    ? t("weekly.noTargetShort", { calories: formatNumber(week.totals.calories, 0, locale) })
                    : t("weekly.ofTargetShort", {
                        calories: formatNumber(week.totals.calories, 0, locale),
                        target: formatNumber(week.totals.target, 0, locale),
                      })}
                </p>
              </div>
              <WeekChart days={week.days} locale={locale} variant="compact" labels={chartLabels} className="w-24 shrink-0 xl:w-32" />
              <ChevronRight className="size-4 shrink-0 text-zinc-600" />
            </Link>
          );
        })}
      </div>

      {!history.weeks.length && <div className="mt-5"><EmptyState title={w.historyTitle} description={w.historyEmpty} /></div>}

      <div className="mt-5 flex justify-between">
        {history.previousPage !== null && (
          <Link href={history.previousPage === 0 ? "/insights/weekly/history" : `/insights/weekly/history?page=${history.previousPage}`} className="inline-flex min-h-11 items-center gap-1 text-xs text-zinc-400">
            <ArrowLeft className="size-4" />{w.newerWeeks}
          </Link>
        )}
        {history.hasMore && (
          <Link href={`/insights/weekly/history?page=${history.nextPage}`} className="ml-auto inline-flex min-h-11 items-center gap-1 text-xs font-semibold text-amber-400">
            {w.loadOlder}<ChevronRight className="size-4" />
          </Link>
        )}
      </div>
    </div>
  </>;
}
