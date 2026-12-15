import type { Prisma } from "@prisma/client";
import { scaleNutrients } from "@/lib/nutrition/calculations";
import type { Meal } from "@/lib/diary/edit";
import { localDateFor, mealForDate } from "@/lib/utils";

/**
 * A scan and its diary entry are one record from the user's point of view: scanning is logging.
 * `processScan` builds the entry with this module inside the same transaction that writes the
 * nutrition version, so a completed scan can never exist without its entry, and a failed analysis
 * can never create one.
 *
 * Deliberately pure (no `server-only`, no database import) so the amount/day rules are unit
 * tested; the write itself lives in `src/lib/scans/process.ts`.
 */
export function diaryMutationIdForScan(scanId: string) {
  // Deterministic instead of random: `FoodLogEntry` is unique on (userId, clientMutationId), so a
  // retried scan re-uses its slot instead of creating a second entry for the same analysis.
  return `scan:${scanId}`;
}

/** The subset of a `ScanNutritionVersion` the diary snapshot is derived from. */
export type ScanNutritionSnapshot = {
  id: string;
  foodName: string;
  servingDescription: string;
  servingGrams: number | null;
  basis: "PER_SERVING" | "PER_100G";
  calories: number | null;
  proteinGrams: number | null;
  carbsGrams: number | null;
  fatsGrams: number | null;
  fiberGrams: number | null;
  sugarGrams: number | null;
  sodiumMg: number | null;
};

/** The entry logged immediately before a scan, if any. */
export type PreviousLog = { meal: Meal; consumedAt: Date } | null;

/**
 * How long a meal keeps claiming later scans. Several dishes of one sitting are scanned
 * back to back, so the second plate must not jump from breakfast to lunch when the clock
 * crosses a bucket boundary mid-meal.
 */
export const MEAL_CARRY_OVER_MS = 60 * 60 * 1000;

export type AutoLogInput = {
  scanId: string;
  userId: string;
  scannedAt: Date;
  timezone: string;
  version: ScanNutritionSnapshot;
  previous?: PreviousLog;
};

/**
 * How much of the analysed food the scan is assumed to represent: one serving, or the package's
 * own serving weight for a per-100 g panel. The user can change both in the diary afterwards.
 */
export function autoLogAmount(version: Pick<ScanNutritionSnapshot, "basis" | "servingGrams">) {
  // A model may report 0 for an unknown serving weight. That would log a 0 g entry whose amount
  // can never anchor a later rescale, so treat any non-positive weight like a missing one.
  const grams = version.servingGrams !== null && version.servingGrams > 0 ? version.servingGrams : 100;
  return version.basis === "PER_100G"
    ? { servingQuantity: null, consumedGrams: grams }
    : { servingQuantity: 1, consumedGrams: null };
}

/**
 * The amount a re-estimated version is applied to. The user's already-chosen amount is kept
 * verbatim; it only resets when the new version's basis no longer matches the stored shape
 * (per-100 g entries carry grams, per-serving entries carry a serving count).
 */
export function reconcileAutoLogAmount(
  existing: { servingQuantity: number | null; consumedGrams: number | null },
  version: Pick<ScanNutritionSnapshot, "basis" | "servingGrams">,
) {
  if (version.basis === "PER_100G") {
    const grams = existing.consumedGrams !== null && existing.consumedGrams > 0
      ? existing.consumedGrams
      : autoLogAmount(version).consumedGrams ?? 100;
    return { servingQuantity: null, consumedGrams: grams };
  }
  const servings = existing.servingQuantity !== null && existing.servingQuantity > 0 ? existing.servingQuantity : 1;
  return { servingQuantity: servings, consumedGrams: null };
}

/**
 * The meal a scan is logged under: the previous entry's meal when that entry is at most an hour
 * old, otherwise the clock bucket. Purely gap-based, so a late dinner at 23:50 does carry a
 * 00:20 scan into `DINNER` rather than starting the new day with a different meal.
 */
export function mealForScan(scannedAt: Date, timezone: string, previous?: PreviousLog) {
  if (previous) {
    const gap = scannedAt.getTime() - previous.consumedAt.getTime();
    if (gap >= 0 && gap <= MEAL_CARRY_OVER_MS) return previous.meal;
  }
  return mealForDate(scannedAt, timezone);
}

export function buildAutoLogData({ scanId, userId, scannedAt, timezone, version, previous }: AutoLogInput): Prisma.FoodLogEntryUncheckedCreateInput {
  const { servingQuantity, consumedGrams } = autoLogAmount(version);
  const scaled = scaleNutrients(version, version.basis, servingQuantity ?? undefined, consumedGrams ?? undefined);
  const localDate = localDateFor(scannedAt, timezone);
  return {
    userId,
    clientMutationId: diaryMutationIdForScan(scanId),
    scanId,
    nutritionVersionId: version.id,
    // The scan happens at the meal, so its timestamp is the best default consumption time.
    consumedAt: scannedAt,
    localDate: new Date(`${localDate}T00:00:00.000Z`),
    timezone,
    meal: mealForScan(scannedAt, timezone, previous),
    servingQuantity,
    consumedGrams,
    foodName: version.foodName,
    servingDescription: version.servingDescription,
    // Missing nutrients stay missing: an unreadable value must never become zero.
    calories: scaled.calories ?? null,
    proteinGrams: scaled.proteinGrams ?? null,
    carbsGrams: scaled.carbsGrams ?? null,
    fatsGrams: scaled.fatsGrams ?? null,
    fiberGrams: scaled.fiberGrams ?? null,
    sugarGrams: scaled.sugarGrams ?? null,
    sodiumMg: scaled.sodiumMg ?? null,
  };
}

