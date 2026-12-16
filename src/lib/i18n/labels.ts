import type { TranslationKey, Translator } from "./t";

// Enum literals stay in the database and API; only the badge label is translated.
// Unknown values fall back to a de-underscored literal so a new enum member never
// renders as a missing-translation key.
const STATUS_KEYS = {
  COMPLETED: "scans.statusCompleted",
  FAILED: "scans.statusFailed",
  PROCESSING: "scans.statusProcessing",
  CANCELLED: "scans.statusCancelled",
} as const satisfies Record<string, TranslationKey>;

const SOURCE_KEYS = {
  IMAGE: "scanSource.image",
  TEXT: "scanSource.text",
  BARCODE: "scanSource.barcode",
} as const satisfies Record<string, TranslationKey>;

// Where the numbers came from. Replaces the old "needs review" badge: nothing needs approval, but
// it still matters whether a value came from a database or was estimated by the model.
const PROVENANCE_KEYS = {
  FOOD_DATABASE: "provenance.foodDatabase",
  AI_ESTIMATE: "provenance.aiEstimate",
  USER_CORRECTION: "provenance.userCorrection",
  MIXED: "provenance.mixed",
} as const satisfies Record<string, TranslationKey>;

export function provenanceLabel(provenance: string, t: Translator, modelAlias?: string | null): string {
  if (provenance === "AI_ESTIMATE" && modelAlias) return modelAlias;
  const key = (PROVENANCE_KEYS as Record<string, TranslationKey | undefined>)[provenance];
  return key ? t(key) : provenance.replace(/_/g, " ");
}

export function statusLabel(status: string, t: Translator): string {
  const key = (STATUS_KEYS as Record<string, TranslationKey | undefined>)[status];
  return key ? t(key) : status.replace(/_/g, " ");
}

export function sourceLabel(source: string, t: Translator): string {
  const key = (SOURCE_KEYS as Record<string, TranslationKey | undefined>)[source];
  return key ? t(key) : source.replace(/_/g, " ");
}

export function mealLabel(meal: string, t: Translator): string {
  const key = (
    {
      BREAKFAST: "meal.breakfast",
      LUNCH: "meal.lunch",
      DINNER: "meal.dinner",
      SNACK: "meal.snack",
    } as const satisfies Record<string, TranslationKey>
  ) as Record<string, TranslationKey | undefined>;
  const resolved = key[meal];
  return resolved ? t(resolved) : meal;
}
