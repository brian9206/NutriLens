/**
 * The shape the scan detail and diary entry pages render. Plain types only (no `server-only`) so
 * client components can accept the same object.
 */
export type ScanDto = {
  id: string; source: string; status: string; scannedAt: string; mediaId: string | null; failureCode: string | null; currentVersion: number; bookmarked?: boolean; archived?: boolean;
  /** User notes that re-estimate this analysis; the newest ones are applied on the next run. */
  clarifications: string[];
  /** Display name of the model that produced the current AI analysis. */
  modelAlias: string | null;
  /** The diary entry written by the analysis; `null` while it is still running (or after it failed). */
  entryId?: string | null;
  current: null | { version: number; foodName: string; brand: string | null; servingDescription: string; servingGrams: number | null; basis: string; calories: number | null; proteinGrams: number | null; carbsGrams: number | null; fatsGrams: number | null; fiberGrams: number | null; sugarGrams: number | null; sodiumMg: number | null; rating: string | null; provenance: string; confidence: number | null; fieldsNeedingReview: string[]; micronutrients: { name: string; amount: number | null; unit: string; percentDailyValue?: number | null }[] };
  narrative: null | { summary: string; healthInsight: string; tags: string[]; ingredients: { text: string; localizedName?: string | null; plainName?: string | null; eNumber?: string | null }[]; alternatives: { name: string; reason: string; servingDescription: string; calories: number | null; proteinGrams: number | null; carbsGrams: number | null; fatsGrams: number | null; sugarGrams: number | null; fiberGrams: number | null; sodiumMg: number | null; allergens?: string[] }[]; allergenConflicts: string[]; allergenStatus: string };
};
