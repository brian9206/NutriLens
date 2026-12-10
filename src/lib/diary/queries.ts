import "server-only";
import type { FoodLogEntry, MealType, ScanSource, ScanStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { effectiveTargetFor } from "@/lib/db/profile";
import { localDateFor } from "@/lib/utils";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { createTranslator } from "@/lib/i18n/t";
import type { AttentionScanDto, DiaryEntryDto } from "@/lib/diary/types";
import type { Locale } from "@/lib/i18n/config";

const toNumber = (v: unknown) => v === null || v === undefined ? null : Number(v);

/**
 * The diary entry is the user-facing record; a scan is only the analysis behind it. Every read
 * that lists food therefore starts from `FoodLogEntry` and pulls just enough scan data for the
 * photo and the bookmark badge.
 */
export const diaryLogInclude = {
  scan: { select: { id: true, source: true, status: true, mediaId: true, bookmark: { select: { createdAt: true } } } },
} as const;

type LogRow = FoodLogEntry & {
  scan?: { id: string; source: ScanSource; status: ScanStatus; mediaId: string | null; bookmark: { createdAt: Date } | null } | null;
};

export function serializeLog(log: LogRow): DiaryEntryDto {
  return {
    id: log.id, scanId: log.scanId, consumedAt: log.consumedAt.toISOString(), localDate: log.localDate.toISOString().slice(0, 10),
    meal: log.meal, servingQuantity: toNumber(log.servingQuantity), consumedGrams: toNumber(log.consumedGrams),
    foodName: log.foodName, servingDescription: log.servingDescription, calories: toNumber(log.calories),
    proteinGrams: toNumber(log.proteinGrams), carbsGrams: toNumber(log.carbsGrams), fatsGrams: toNumber(log.fatsGrams),
    fiberGrams: toNumber(log.fiberGrams), sugarGrams: toNumber(log.sugarGrams), sodiumMg: toNumber(log.sodiumMg),
    version: log.version,
    // Anything past the first version came from the edit form in the diary.
    edited: log.version > 1,
    mediaId: log.scan?.mediaId ?? null,
    source: log.scan?.source ?? null,
    scanStatus: log.scan?.status ?? null,
    bookmarked: Boolean(log.scan?.bookmark),
  };
}

export function serializeWater(water: Awaited<ReturnType<typeof prisma.hydrationEntry.findMany>>[number]) {
  return { id: water.id, amountMl: water.amountMl, consumedAt: water.consumedAt.toISOString() };
}

/** An in-flight or failed analysis has no entry yet, so it is listed separately for that day. */
export function serializeAttention(scan: { id: string; status: ScanStatus; source: ScanSource; mediaId: string | null; scannedAt: Date; failureCode: string | null }): AttentionScanDto {
  return { id: scan.id, status: scan.status, source: scan.source, mediaId: scan.mediaId, scannedAt: scan.scannedAt.toISOString(), failureCode: scan.failureCode };
}

/**
 * A scan only exists without an entry while it is processing or after it failed, which is
 * exactly when the diary must offer retry/delete instead of a food record.
 */
async function attentionFor(userId: string, timezone: string, date?: string) {
  const scans = await prisma.scan.findMany({
    where: {
      userId, status: { in: ["PROCESSING", "FAILED"] },
      // Generous UTC window, then filtered by the user's local date below: avoids doing
      // timezone arithmetic against a `timestamptz` column for a handful of rows.
      ...(date ? { scannedAt: { gte: new Date(new Date(`${date}T12:00:00.000Z`).getTime() - 36 * 3600_000), lte: new Date(new Date(`${date}T12:00:00.000Z`).getTime() + 36 * 3600_000) } } : {}),
      foodLogs: { none: { deletedAt: null } },
    },
    orderBy: [{ scannedAt: "desc" }, { id: "desc" }],
  });
  return scans.filter((scan) => date ? localDateFor(scan.scannedAt, timezone) === date : true).map(serializeAttention);
}

export async function getDiary(userId: string, date: string, timezone: string) {
  const localDate = new Date(`${date}T00:00:00.000Z`);
  const [logs, water, attention] = await Promise.all([
    prisma.foodLogEntry.findMany({ where: { userId, localDate, deletedAt: null }, include: diaryLogInclude, orderBy: { consumedAt: "asc" } }),
    prisma.hydrationEntry.findMany({ where: { userId, localDate, deletedAt: null }, orderBy: { consumedAt: "asc" } }),
    attentionFor(userId, timezone, date),
  ]);
  return { logs: logs.map(serializeLog), water: water.map(serializeWater), attention };
}


export async function getDashboard(userId: string, timezone: string, locale: Locale, date?: string) {
  const day = date || localDateFor(new Date(), timezone);
  const { logs, water, attention } = await getDiary(userId, day, timezone);
  const target = await effectiveTargetFor(userId, day);
  const sum = (key: "calories" | "proteinGrams" | "carbsGrams" | "fatsGrams" | "fiberGrams" | "sugarGrams" | "sodiumMg") => {
    const values = logs.map((row) => row[key]);
    if (!values.some((v) => v !== null)) return null;
    return values.reduce<number>((total, v) => total + (v ?? 0), 0);
  };
  const totals = {
    calories: sum("calories"), proteinGrams: sum("proteinGrams"), carbsGrams: sum("carbsGrams"), fatsGrams: sum("fatsGrams"),
    fiberGrams: sum("fiberGrams"), sugarGrams: sum("sugarGrams"), sodiumMg: sum("sodiumMg"),
  };
  const incomplete = logs.some((row) => row.calories === null || row.proteinGrams === null || row.carbsGrams === null || row.fatsGrams === null);
  const targetDto = target ? {
    id: target.id, effectiveDate: target.effectiveDate.toISOString().slice(0, 10), calories: target.calories,
    proteinGrams: Number(target.proteinGrams), carbsGrams: Number(target.carbsGrams), fatsGrams: Number(target.fatsGrams), hydrationMl: target.hydrationMl,
  } : null;
  const hydrationMl = water.reduce((total, row) => total + row.amountMl, 0);
  return { date: day, timezone, totals, incomplete, target: targetDto, hydrationMl, logs, water, attention };
}

export async function getEntryForUser(entryId: string, userId: string) {
  return prisma.foodLogEntry.findFirst({
    where: { id: entryId, userId, deletedAt: null },
    include: diaryLogInclude,
  });
}

export const HISTORY_PAGE_SIZE = 12;

/**
 * The old scan archive, re-pointed at the diary entry: one searchable list of everything you
 * logged, plus the entry-less scans that still need attention.
 */
export async function getHistory(userId: string, options: { q?: string; meal?: string; bookmarked?: boolean; cursor?: string; limit?: number }) {
  const limit = options.limit ?? HISTORY_PAGE_SIZE;
  const [logs, attention] = await Promise.all([
    prisma.foodLogEntry.findMany({
      where: {
        userId, deletedAt: null,
        ...(options.q ? { foodName: { contains: options.q, mode: "insensitive" as const } } : {}),
        ...(options.meal ? { meal: options.meal as MealType } : {}),
        ...(options.bookmarked ? { scan: { bookmark: { isNot: null } } } : {}),
      },
      include: diaryLogInclude,
      orderBy: [{ consumedAt: "desc" }, { id: "desc" }],
      take: limit + 1,
      ...(options.cursor ? { cursor: { id: options.cursor }, skip: 1 } : {}),
    }),
    attentionFor(userId, "UTC"),
  ]);
  const hasMore = logs.length > limit;
  const visible = logs.slice(0, limit);
  return { entries: visible.map(serializeLog), hasMore, nextCursor: hasMore ? visible.at(-1)!.id : null, attention };
}

export async function getWeeklyInsight(userId: string, start: string, locale: Locale) {
  const dict = await getDictionary(locale);
  const t = createTranslator(locale, dict);
  const dates = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(`${start}T00:00:00.000Z`);
    d.setUTCDate(d.getUTCDate() + i);
    return d;
  });
  const logs = await prisma.foodLogEntry.findMany({ where: { userId, localDate: { in: dates }, deletedAt: null } });
  const water = await prisma.hydrationEntry.findMany({ where: { userId, localDate: { in: dates }, deletedAt: null } });
  const days = new Map<string, typeof logs>();
  for (const log of logs) {
    const key = log.localDate.toISOString().slice(0, 10);
    days.set(key, [...(days.get(key) ?? []), log]);
  }
  const activeDays = [...days.values()];
  const avgCalories = activeDays.length ? activeDays.reduce((sum, rows) => sum + rows.reduce((s, row) => s + Number(row.calories ?? 0), 0), 0) / activeDays.length : null;
  const totalProtein = logs.reduce((sum, row) => sum + Number(row.proteinGrams ?? 0), 0);
  const waterMl = water.reduce((sum, row) => sum + row.amountMl, 0);
  const counts = new Map<string, number>();
  logs.forEach((row) => counts.set(row.foodName, (counts.get(row.foodName) ?? 0) + 1));
  const topFoods = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([name, count]) => ({ name, count }));
  const metrics = { loggedDays: activeDays.length, averageCalories: avgCalories, totalProtein: logs.length ? totalProtein : null, hydrationMl: water.length ? waterMl : null, topFoods };
  const narrative = !activeDays.length
    ? dict.insights.narrativeEmpty
    : avgCalories !== null
      ? t("insights.narrativeWithAvg", { days: activeDays.length, calories: Math.round(avgCalories), liters: (waterMl / 1000).toFixed(2) })
      : t("insights.narrativeWithoutAvg", { days: activeDays.length, liters: (waterMl / 1000).toFixed(2) });
  return { start, metrics, narrative };
}
