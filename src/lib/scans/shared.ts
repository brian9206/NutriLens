import type { ScanDto } from "@/lib/scans/dto";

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
