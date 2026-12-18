export const ACTIVITY_MULTIPLIER = {
  SEDENTARY: 1.2,
  LIGHT: 1.375,
  MODERATE: 1.55,
  ACTIVE: 1.725,
  VERY_ACTIVE: 1.9,
} as const;

export type Activity = keyof typeof ACTIVITY_MULTIPLIER;
export type CalorieMethod = "katch-mcardle-v1" | "mifflin-generic-v1";

function hasValidBodyFat(bodyFatPct: number | null | undefined): bodyFatPct is number {
  return typeof bodyFatPct === "number" && Number.isFinite(bodyFatPct) && bodyFatPct > 0 && bodyFatPct < 100;
}

export function calorieMethodFor(bodyFatPct?: number | null): CalorieMethod {
  return hasValidBodyFat(bodyFatPct) ? "katch-mcardle-v1" : "mifflin-generic-v1";
}

export function calculateCalorieTarget(
  weightKg: number,
  heightCm: number,
  age: number,
  activity: Activity,
  bodyFatPct?: number | null,
) {
  const bmr = hasValidBodyFat(bodyFatPct)
    ? 370 + 21.6 * (weightKg * (1 - bodyFatPct / 100))
    : 10 * weightKg + 6.25 * heightCm - 5 * age + 5;
  return Math.round(bmr * ACTIVITY_MULTIPLIER[activity]);
}

export function calculateMacroTargets(calories: number) {
  return {
    proteinGrams: Math.round((calories * 0.2) / 4),
    carbsGrams: Math.round((calories * 0.5) / 4),
    fatsGrams: Math.round((calories * 0.3) / 9),
  };
}

export function calculateHydrationTarget(weightKg: number) {
  return Math.round(weightKg * 35);
}

type NutrientInput = {
  calories?: number | null;
  proteinGrams?: number | null;
  carbsGrams?: number | null;
  fatsGrams?: number | null;
  fiberGrams?: number | null;
  sugarGrams?: number | null;
  sodiumMg?: number | null;
};

export function scaleNutrients(
  value: NutrientInput,
  basis: "PER_SERVING" | "PER_100G",
  servingQuantity?: number,
  consumedGrams?: number,
): NutrientInput {
  const multiplier =
    basis === "PER_100G"
      ? consumedGrams !== undefined ? consumedGrams / 100 : 0
      : servingQuantity ?? 1;
  const scale = (v: number | null | undefined) => v === null || v === undefined ? null : v * multiplier;
  return {
    calories: scale(value.calories),
    proteinGrams: scale(value.proteinGrams),
    carbsGrams: scale(value.carbsGrams),
    fatsGrams: scale(value.fatsGrams),
    fiberGrams: scale(value.fiberGrams),
    sugarGrams: scale(value.sugarGrams),
    sodiumMg: scale(value.sodiumMg),
  };
}

export type AllergenDefinition = { key: string; name: string; synonyms: string[] };

export const ALLERGENS: AllergenDefinition[] = [
  { key: "milk", name: "Milk", synonyms: ["milk", "dairy", "whey", "casein", "lactose", "butter", "cream", "cheese", "yogurt"] },
  { key: "egg", name: "Egg", synonyms: ["egg", "albumin", "mayonnaise"] },
  { key: "fish", name: "Fish", synonyms: ["fish", "salmon", "tuna", "cod", "anchovy", "sardine", "mackerel"] },
  { key: "shellfish", name: "Crustacean shellfish", synonyms: ["shellfish", "shrimp", "prawn", "crab", "lobster", "crayfish"] },
  { key: "tree_nuts", name: "Tree nuts", synonyms: ["tree nut", "almond", "walnut", "cashew", "pistachio", "hazelnut", "pecan", "macadamia"] },
  { key: "peanuts", name: "Peanuts", synonyms: ["peanut", "groundnut"] },
  { key: "wheat", name: "Wheat", synonyms: ["wheat", "flour", "semolina", "spelt", "durum"] },
  { key: "soy", name: "Soy", synonyms: ["soy", "soya", "tofu", "edamame", "tempeh"] },
  { key: "sesame", name: "Sesame", synonyms: ["sesame", "tahini"] },
  { key: "gluten", name: "Gluten", synonyms: ["gluten", "barley", "rye", "wheat", "spelt", "malt"] },
];

export function normalizeIngredient(value: string) {
  return value.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
}

export function matchAllergens(ingredients: string[], userAllergens: string[], offAllergens: string[] = []) {
  const selected = new Set(userAllergens);
  const haystack = normalizeIngredient([...ingredients, ...offAllergens].join(" "));
  return ALLERGENS.filter((allergen) => {
    if (!selected.has(allergen.key)) return false;
    return allergen.synonyms.some((synonym) => {
      const normalized = normalizeIngredient(synonym);
      return new RegExp(`(^| )${normalized.replace(/ /g, "\\s+")}( |$)`).test(haystack);
    });
  }).map((allergen) => allergen.key);
}

/**
 * The "please verify" note a matched allergen produces on the scan version. Exported so the share
 * page can drop those notes — they describe the owner's allergies, not the food — with the same
 * string `processScan` writes, instead of matching on wording.
 */
export const ALLERGEN_NOTE_PREFIX = "Allergen conflict: ";

export function allergenNote(key: string) {
  return `${ALLERGEN_NOTE_PREFIX}${key}`;
}

/** Review notes with the owner-specific allergen conflicts removed. */
export function nonAllergenReviewNotes(notes: string[]) {
  return notes.filter((note) => !note.startsWith(ALLERGEN_NOTE_PREFIX));
}

