import { overallNutriScore } from "@/lib/nutrition/nutri-score";
import { addDays, weekDates } from "./week";

export type DailyCalories = {
  date: string;
  /** Sum of the day's known calorie values, or 0 when nothing was logged. */
  calories: number;
  /** True when at least one entry on the day has an unknown calorie value. */
  partial: boolean;
  loggedEntries: number;
  /** Effective daily calorie target, or null when no target covered that date. */
  target: number | null;
  /** Overall grade from the day's rated entries, or null when none are rated. */
  rating: string | null;
};

export type WeekTotals = {
  /** All known calories for the week, including days with no records (0). */
  calories: number;
  /** Target summed over the days that can actually be compared. */
  target: number | null;
  /** Intake minus target across comparable days only. Negative is under target. */
  difference: number | null;
  partial: boolean;
  /** Days with at least one entry; days without records are not comparable. */
  loggedDays: number;
  /** Days with no entries at all, excluded from the difference. */
  unknownDays: number;
};

export type DifferenceTone = "under" | "over" | "even" | "unknown";

export function differenceTone(difference: number | null): DifferenceTone {
  if (difference === null) return "unknown";
  // Sub-calorie drift is rounding noise, not a meaningful over/under day.
  if (Math.round(difference) === 0) return "even";
  return difference < 0 ? "under" : "over";
}

/**
 * Weekly totals. Only days that have a record *and* a target are comparable: a
 * day the user never logged must not be reported as a full day of deficit, and
 * a day without a target has nothing to compare against.
 */
export function sumWeek(days: DailyCalories[]): WeekTotals {
  const calories = days.reduce((total, day) => total + day.calories, 0);
  const comparable = days.filter((day) => day.loggedEntries > 0 && day.target !== null);
  const target = comparable.length
    ? comparable.reduce((total, day) => total + (day.target as number), 0)
    : null;
  const comparedCalories = comparable.reduce((total, day) => total + day.calories, 0);
  return {
    calories,
    target,
    difference: target === null ? null : comparedCalories - target,
    partial: days.some((day) => day.partial),
    loggedDays: days.filter((day) => day.loggedEntries > 0).length,
    unknownDays: days.filter((day) => day.loggedEntries === 0).length,
  };
}

export type Baseline = { date: string; target: number | null };

/** One target value per day, so a mid-week target change renders as a step line. */
export function targetBaseline(days: DailyCalories[]): Baseline[] {
  return days.map((day) => ({ date: day.date, target: day.target }));
}

export type LogRow = { localDate: Date; calories: unknown; proteinGrams: unknown; foodName: string; rating?: string | null };
export type WaterRow = { localDate: Date; amountMl: number };

const toNumber = (value: unknown) => (value === null || value === undefined ? null : Number(value));

/**
 * Builds the seven chart days from raw diary rows. Days without entries stay in
 * the series with 0 kcal so the week always renders Monday–Sunday.
 */
export function buildDailyCalories(
  start: string,
  rows: LogRow[],
  targets: Map<string, number | null>,
): DailyCalories[] {
  return weekDates(start).map((date) => {
    const dayRows = rows.filter((row) => row.localDate.toISOString().slice(0, 10) === date);
    const values = dayRows.map((row) => toNumber(row.calories));
    return {
      date,
      calories: values.reduce<number>((total, value) => total + (value ?? 0), 0),
      partial: values.some((value) => value === null),
      loggedEntries: dayRows.length,
      target: targets.get(date) ?? null,
      rating: overallNutriScore(dayRows.map((row) => row.rating)),
    };
  });
}

/**
 * The record-based insight metrics, unchanged from the previous weekly insight:
 * averages only count days that actually have entries.
 */
export function buildInsightMetrics(rows: LogRow[], water: WaterRow[]) {
  const loggedDays = new Set(rows.map((row) => row.localDate.toISOString().slice(0, 10))).size;
  const averageCalories = loggedDays
    ? rows.reduce((total, row) => total + (toNumber(row.calories) ?? 0), 0) / loggedDays
    : null;
  const totalProtein = rows.reduce((total, row) => total + (toNumber(row.proteinGrams) ?? 0), 0);
  const waterMl = water.reduce((total, row) => total + row.amountMl, 0);
  const counts = new Map<string, number>();
  rows.forEach((row) => counts.set(row.foodName, (counts.get(row.foodName) ?? 0) + 1));
  const topFoods = [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([name, count]) => ({ name, count }));
  return {
    loggedDays,
    averageCalories,
    totalProtein: rows.length ? totalProtein : null,
    hydrationMl: water.length ? waterMl : null,
    topFoods,
  };
}

/** Compact per-week totals used by the history list. */
export function buildHistoryWeek(start: string, rows: LogRow[], targets: Map<string, number | null>) {
  const days = buildDailyCalories(start, rows, targets);
  const totals = sumWeek(days);
  return { start, end: addDays(start, 6), days, totals };
}
