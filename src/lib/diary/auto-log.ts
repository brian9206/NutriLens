import type { Prisma } from "@prisma/client";
import { scaleNutrients } from "@/lib/nutrition/calculations";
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

export type AutoLogInput = {
  scanId: string;
  userId: string;
  scannedAt: Date;
  timezone: string;
  version: ScanNutritionSnapshot;
};

/**
 * How much of the analysed food the scan is assumed to represent: one serving, or the package's
 * own serving weight for a per-100 g panel. The user can change both in the diary afterwards.
 */
export function autoLogAmount(version: Pick<ScanNutritionSnapshot, "basis" | "servingGrams">) {
  return version.basis === "PER_100G"
    ? { servingQuantity: null, consumedGrams: version.servingGrams ?? 100 }
    : { servingQuantity: 1, consumedGrams: null };
}

export function buildAutoLogData({ scanId, userId, scannedAt, timezone, version }: AutoLogInput): Prisma.FoodLogEntryUncheckedCreateInput {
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
    meal: mealForDate(scannedAt, timezone),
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

