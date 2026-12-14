import { autoLogAmount } from "@/lib/diary/auto-log";
import { scaleNutrients } from "@/lib/nutrition/calculations";
import { localDateFor, mealForDate } from "@/lib/utils";
import type { DiaryEntryDto } from "@/lib/diary/types";
import type { ScanDto } from "@/lib/scans/dto";

/**
 * A share link pins a version of a scan, not a `FoodLogEntry`, so the share page rebuilds the entry
 * the analysis would have logged. The amount and the scaling use the same helpers the analysis uses
 * (`autoLogAmount`, `scaleNutrients`), so the shared numbers are the numbers the owner saw; only the
 * rounding differs, because the diary stores `Decimal(…, 2)` columns.
 *
 * Times are bucketed in UTC: the visitor has no claim on the owner's timezone, and the scan
 * timestamp is already part of what the link shows.
 */
export const SHARED_TIMEZONE = "UTC";

const round = (value: number | null | undefined) => (value === null || value === undefined ? null : Math.round(value * 100) / 100);

/** The pinned `ScanNutritionVersion` fields the entry snapshot is rebuilt from. */
export type SharedVersion = {
  foodName: string;
  servingDescription: string;
  servingGrams: number | null;
  basis: string;
  calories: number | null;
  proteinGrams: number | null;
  carbsGrams: number | null;
  fatsGrams: number | null;
  fiberGrams: number | null;
  sugarGrams: number | null;
  sodiumMg: number | null;
};

export type SharedEntryInput = {
  scanId: string;
  scannedAt: Date | string;
  source: string;
  scanStatus: string;
  mediaId: string | null;
  version: SharedVersion;
};

export function buildSharedEntry({ scanId, scannedAt, source, scanStatus, mediaId, version }: SharedEntryInput): DiaryEntryDto {
  const at = new Date(scannedAt);
  const basis = version.basis === "PER_100G" ? "PER_100G" : "PER_SERVING";
  const { servingQuantity, consumedGrams } = autoLogAmount({ basis, servingGrams: version.servingGrams });
  const scaled = scaleNutrients(version, basis, servingQuantity ?? undefined, consumedGrams ?? undefined);
  return {
    id: `shared:${scanId}`,
    scanId,
    consumedAt: at.toISOString(),
    localDate: localDateFor(at, SHARED_TIMEZONE),
    // The share page has no entry to inherit a meal from, so it uses the clock bucket alone.
    meal: mealForDate(at, SHARED_TIMEZONE),
    servingQuantity,
    consumedGrams,
    foodName: version.foodName,
    servingDescription: version.servingDescription,
    calories: round(scaled.calories),
    proteinGrams: round(scaled.proteinGrams),
    carbsGrams: round(scaled.carbsGrams),
    fatsGrams: round(scaled.fatsGrams),
    fiberGrams: round(scaled.fiberGrams),
    sugarGrams: round(scaled.sugarGrams),
    sodiumMg: round(scaled.sodiumMg),
    // The pinned version is immutable and the visitor never edits it, so there is no edit history
    // and no bookmark state to show.
    version: 1,
    edited: false,
    mediaId,
    source,
    scanStatus,
    bookmarked: false,
  };
}

/**
 * Removes everything computed against the owner's allergy list before a scan is shown to a visitor:
 * the ingredient conflicts, and the per-alternative matches stored inside the narrative JSON. The
 * analysis itself stays — only the owner's personal allergen selection is dropped.
 */
export function withoutOwnerAllergens(scan: ScanDto): ScanDto {
  if (!scan.narrative) return scan;
  return {
    ...scan,
    narrative: {
      ...scan.narrative,
      allergenConflicts: [],
      // Without the owner's allergies there is nothing to check against, so the state is unknown
      // rather than an empty "all clear".
      allergenStatus: "UNKNOWN",
      alternatives: scan.narrative.alternatives.map((alt) => ({ ...alt, allergens: [] })),
    },
  };
}
