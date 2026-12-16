import { describe, expect, it } from "vitest";
import { aiNutritionSchema } from "@/lib/ai/schema";

// The exact shape `buildScanPrompt` asks for, with every nutrient readable.
function analysis(overrides: Record<string, unknown> = {}) {
  return {
    foodName: "Chicken rice bowl",
    brand: null,
    servingDescription: "1 bowl (380 g)",
    servingGrams: 380,
    basis: "PER_SERVING",
    calories: 620,
    proteinGrams: 38,
    carbsGrams: 72,
    fatsGrams: 18,
    fiberGrams: 6,
    sugarGrams: 5,
    sodiumMg: 980,
    rating: "B",
    isProcessed: false,
    tags: ["rice bowl"],
    summary: "A rice bowl with chicken and vegetables.",
    healthInsight: "Solid protein with moderate sodium.",
    ingredients: [{ text: "chicken breast", localizedName: "雞胸肉", plainName: null, eNumber: null, confidence: 0.9 }],
    micronutrients: [],
    alternatives: [],
    confidence: 0.7,
    ...overrides,
  };
}

const alternative = {
  name: "Brown rice bowl",
  reason: "More fiber for the same protein",
  servingDescription: "1 bowl (380 g)",
  calories: 600,
  proteinGrams: 36,
  carbsGrams: 70,
  fatsGrams: 16,
  sugarGrams: 4,
  fiberGrams: 9,
  sodiumMg: 900,
  ingredients: ["brown rice", "chicken breast"],
};

function without(value: Record<string, unknown>, ...keys: string[]) {
  const copy = { ...value };
  for (const key of keys) delete copy[key];
  return copy;
}

describe("AI nutrition response schema", () => {
  it("parses a complete analysis", () => {
    const parsed = aiNutritionSchema.parse(analysis({ alternatives: [alternative] }));
    expect(parsed.calories).toBe(620);
    expect(parsed.alternatives[0].fiberGrams).toBe(9);
  });

  // A scan must not fail because an alternative lacks a secondary nutrient: one rejected key used
  // to throw away the whole analysis (`Scan processing failed ... alternatives[0].fiberGrams`).
  it("keeps alternatives whose nutrient keys the model omitted", () => {
    const parsed = aiNutritionSchema.parse(analysis({
      alternatives: [without(alternative, "fiberGrams"), without(alternative, "fiberGrams", "sodiumMg")],
    }));
    expect(parsed.alternatives).toHaveLength(2);
    expect(parsed.alternatives.map((alt) => alt.fiberGrams)).toEqual([null, null]);
    expect(parsed.alternatives.map((alt) => alt.sodiumMg)).toEqual([900, null]);
    expect(parsed.alternatives[0].calories).toBe(600);
    expect(parsed.alternatives[0].ingredients).toEqual(["brown rice", "chicken breast"]);
  });

  it("treats omitted top-level nutrients as unknown instead of failing the scan", () => {
    const parsed = aiNutritionSchema.parse(without(analysis(), "fiberGrams", "sodiumMg"));
    expect(parsed.fiberGrams).toBeNull();
    expect(parsed.sodiumMg).toBeNull();
    expect(parsed.calories).toBe(620);
  });

  it("never turns a missing nutrient into zero, and keeps a zero the model sent", () => {
    const parsed = aiNutritionSchema.parse({
      ...without(analysis(), "sugarGrams"),
      alternatives: [{ ...alternative, fiberGrams: 0 }],
    });
    expect(parsed.sugarGrams).toBeNull();
    expect(parsed.alternatives[0].fiberGrams).toBe(0);
  });

  it("defaults omitted alternatives and micronutrients to empty lists", () => {
    const parsed = aiNutritionSchema.parse(without(analysis(), "alternatives", "micronutrients", "tags"));
    expect(parsed.alternatives).toEqual([]);
    expect(parsed.micronutrients).toEqual([]);
    expect(parsed.tags).toEqual([]);
  });

  it("treats an omitted micronutrient amount as unknown", () => {
    const parsed = aiNutritionSchema.parse(analysis({
      micronutrients: [{ name: "Iron", unit: "mg", percentDailyValue: null }],
    }));
    expect(parsed.micronutrients[0].amount).toBeNull();
  });

  it("still rejects output that cannot identify the food", () => {
    expect(aiNutritionSchema.safeParse(without(analysis(), "foodName")).success).toBe(false);
    expect(aiNutritionSchema.safeParse(without(analysis(), "basis")).success).toBe(false);
  });

  it("still rejects a nutrient the model sent as an invalid number", () => {
    expect(aiNutritionSchema.safeParse(analysis({ calories: -5 })).success).toBe(false);
    expect(aiNutritionSchema.safeParse(analysis({ proteinGrams: "38" })).success).toBe(false);
  });
});
