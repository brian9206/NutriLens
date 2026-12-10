import { localDateFor } from "@/lib/utils";

/**
 * The one edit rule for a diary entry.
 *
 * Kept pure and shared like `src/lib/scans/status.ts` so the API and the edit form cannot drift:
 * the form scales the visible nutrient fields with the same function the Route Handler uses when
 * it persists them.
 *
 * Semantics:
 *  - `undefined` means "leave this field alone"; `null` means "this value is unavailable".
 *  - Changing only the amount (servings or grams) rescales the stored snapshot by the ratio.
 *  - Any explicitly supplied nutrient wins verbatim, because the client has already resolved the
 *    amount change into the numbers it shows. Values are never coerced to zero.
 */
export const MEAL_VALUES = ["BREAKFAST", "LUNCH", "DINNER", "SNACK"] as const;
export type Meal = (typeof MEAL_VALUES)[number];

export const NUTRIENT_FIELDS = ["calories", "proteinGrams", "carbsGrams", "fatsGrams", "fiberGrams", "sugarGrams", "sodiumMg"] as const;
export type NutrientField = (typeof NUTRIENT_FIELDS)[number];
export type Nutrients = Record<NutrientField, number | null>;

export type EntrySnapshot = Nutrients & {
  foodName: string;
  servingDescription: string;
  meal: Meal;
  consumedAt: Date;
  localDate: Date;
  timezone: string;
  servingQuantity: number | null;
  consumedGrams: number | null;
};

export type EntryEditInput = Partial<Omit<EntrySnapshot, NutrientField>> & Partial<Nutrients>;

/** Ratio implied by an amount change; 1 when the amount is untouched or the old amount is unknown. */
export function amountRatio(current: Pick<EntrySnapshot, "servingQuantity" | "consumedGrams">, input: EntryEditInput) {
  if (input.consumedGrams != null && current.consumedGrams) return input.consumedGrams / current.consumedGrams;
  if (input.servingQuantity != null && current.servingQuantity) return input.servingQuantity / current.servingQuantity;
  return 1;
}

export function applyEntryEdit(current: EntrySnapshot, input: EntryEditInput): EntrySnapshot {
  const explicitNutrient = NUTRIENT_FIELDS.some((field) => input[field] !== undefined);
  const ratio = explicitNutrient ? 1 : amountRatio(current, input);
  const consumedAt = input.consumedAt ?? current.consumedAt;
  const timezone = input.timezone ?? current.timezone;
  const next = {
    foodName: input.foodName ?? current.foodName,
    servingDescription: input.servingDescription ?? current.servingDescription,
    meal: input.meal ?? current.meal,
    consumedAt,
    timezone,
    localDate: new Date(`${localDateFor(consumedAt, timezone)}T00:00:00.000Z`),
    servingQuantity: input.servingQuantity !== undefined ? input.servingQuantity : current.servingQuantity,
    consumedGrams: input.consumedGrams !== undefined ? input.consumedGrams : current.consumedGrams,
  } as EntrySnapshot;
  for (const field of NUTRIENT_FIELDS) {
    const value = input[field];
    next[field] = value !== undefined ? value : current[field] === null ? null : current[field] * ratio;
  }
  return next;
}
