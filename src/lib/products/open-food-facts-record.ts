export type OpenFoodFactsRecord = {
  barcode: string | null;
  foodName: string;
  brand: string | null;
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
  ingredientsText: string | null;
  ingredients: string[];
  offAllergens: string[];
  additives: string[];
};

function numberOrNull(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

function stringOrNull(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

function stringArray(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
}

export function readOpenFoodFactsRecord(payload: unknown): OpenFoodFactsRecord {
  const p = payload && typeof payload === "object" ? (payload as Record<string, unknown>) : {};
  const basis = p.basis === "PER_SERVING" ? "PER_SERVING" : "PER_100G";
  const ingredientsText = stringOrNull(p.ingredientsText);
  const ingredients = stringArray(p.ingredients);
  const fallbackIngredients = ingredients.length > 0
    ? ingredients
    : (ingredientsText ?? "")
        .split(/,|;/)
        .map((item) => item.trim())
        .filter(Boolean)
        .slice(0, 100);
  const barcode = stringOrNull(p.barcode);
  const foodName = stringOrNull(p.foodName)?.trim();
  return {
    barcode,
    foodName: foodName || (barcode ? `Product ${barcode}` : "Product"),
    brand: stringOrNull(p.brand),
    servingDescription: stringOrNull(p.servingDescription) || (basis === "PER_SERVING" ? "1 serving" : "100 g"),
    servingGrams: numberOrNull(p.servingGrams),
    basis,
    calories: numberOrNull(p.calories),
    proteinGrams: numberOrNull(p.proteinGrams),
    carbsGrams: numberOrNull(p.carbsGrams),
    fatsGrams: numberOrNull(p.fatsGrams),
    fiberGrams: numberOrNull(p.fiberGrams),
    sugarGrams: numberOrNull(p.sugarGrams),
    sodiumMg: numberOrNull(p.sodiumMg),
    ingredientsText,
    ingredients: fallbackIngredients,
    offAllergens: stringArray(p.offAllergens),
    additives: stringArray(p.additives),
  };
}
