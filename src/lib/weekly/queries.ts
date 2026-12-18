import "server-only";
import { prisma } from "@/lib/db";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { createTranslator } from "@/lib/i18n/t";
import type { Locale } from "@/lib/i18n/config";
import { activeLogFilter } from "@/lib/diary/visibility";
import { overallNutriScore } from "@/lib/nutrition/nutri-score";
import { shiftWeek, weekDates, weekStartFor } from "./week";
import { buildDailyCalories, buildHistoryWeek, buildInsightMetrics, sumWeek } from "./summary";

const dateKey = (value: Date) => value.toISOString().slice(0, 10);

/**
 * Resolves the effective target for each day of the window in one query, so a
 * target change mid-week is reflected per day instead of applying today's value
 * to the whole week.
 */
async function targetsByDate(userId: string, dates: string[]) {
  const rows = await prisma.nutritionTarget.findMany({
    where: { userId, effectiveDate: { lte: new Date(`${dates.at(-1)}T00:00:00.000Z`) } },
    orderBy: [{ effectiveDate: "desc" }, { createdAt: "desc" }],
  });
  const resolved = new Map<string, number | null>();
  for (const date of dates) {
    const target = rows.find((row) => dateKey(row.effectiveDate) <= date);
    resolved.set(date, target?.calories ?? null);
  }
  return resolved;
}

async function loadRows(userId: string, dates: string[]) {
  const range = dates.map((date) => new Date(`${date}T00:00:00.000Z`));
  const [logs, water] = await Promise.all([
    prisma.foodLogEntry.findMany({
      where: { userId, localDate: { in: range }, deletedAt: null, ...activeLogFilter },
      select: {
        localDate: true,
        calories: true,
        proteinGrams: true,
        foodName: true,
        nutritionVersion: { select: { rating: true } },
      },
    }),
    prisma.hydrationEntry.findMany({
      where: { userId, localDate: { in: range }, deletedAt: null },
      select: { localDate: true, amountMl: true },
    }),
  ]);
  return {
    logs: logs.map(({ nutritionVersion, ...row }) => ({
      ...row,
      rating: nutritionVersion?.rating ?? null,
    })),
    water,
  };
}

/** Everything the weekly page shows for one Monday-start week. */
export async function getWeekReport(userId: string, start: string, locale: Locale, today: string, waterTracking = true) {
  const dates = weekDates(start);
  const [targets, { logs, water }] = await Promise.all([targetsByDate(userId, dates), loadRows(userId, dates)]);
  const days = buildDailyCalories(start, logs, targets);
  const totals = sumWeek(days);
  const metrics = buildInsightMetrics(logs, water);
  const rating = overallNutriScore(logs.map((row) => row.rating));

  const dict = await getDictionary(locale);
  const t = createTranslator(locale, dict);
  const liters = (water.reduce((total, row) => total + row.amountMl, 0) / 1000).toFixed(2);
  const narrative = !metrics.loggedDays
    ? dict.insights.narrativeEmpty
    : waterTracking
      ? metrics.averageCalories !== null
        ? t("insights.narrativeWithAvg", {
            days: metrics.loggedDays,
            calories: Math.round(metrics.averageCalories),
            liters,
          })
        : t("insights.narrativeWithoutAvg", { days: metrics.loggedDays, liters })
      : metrics.averageCalories !== null
        ? t("insights.narrativeWithAvgNoWater", {
            days: metrics.loggedDays,
            calories: Math.round(metrics.averageCalories),
          })
        : t("insights.narrativeWithoutAvgNoWater", { days: metrics.loggedDays });

  return {
    start,
    end: dates.at(-1)!,
    dates,
    days,
    totals,
    metrics,
    rating,
    narrative,
    atCurrentWeek: start === weekStartFor(today),
    previousWeek: shiftWeek(start, -1),
    nextWeek: shiftWeek(start, 1),
  };
}

export const HISTORY_WEEKS_PER_PAGE = 12;

/**
 * Recent weeks, newest first. Kept to a bounded window so the page never scans
 * the user's entire diary history.
 */
export async function getWeekHistory(userId: string, today: string, page: number) {
  const current = weekStartFor(today);
  const starts = Array.from({ length: HISTORY_WEEKS_PER_PAGE }, (_, index) =>
    shiftWeek(current, -(page * HISTORY_WEEKS_PER_PAGE + index)),
  );
  const dates = starts.flatMap((start) => weekDates(start));
  const [targets, { logs }] = await Promise.all([targetsByDate(userId, dates), loadRows(userId, dates)]);
  const weeks = starts.map((start) => buildHistoryWeek(start, logs, targets));
  const oldest = await prisma.foodLogEntry.findFirst({
    where: { userId, deletedAt: null, ...activeLogFilter },
    orderBy: { localDate: "asc" },
    select: { localDate: true },
  });
  return {
    weeks,
    page,
    // Stop offering more pages once the diary has no entries older than the window.
    hasMore: Boolean(oldest && weekStartFor(dateKey(oldest.localDate)) < starts.at(-1)!),
    nextPage: page + 1,
    previousPage: page > 0 ? page - 1 : null,
  };
}
