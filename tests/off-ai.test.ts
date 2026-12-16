import { describe, expect, it } from "vitest";
import type { AiNutrition } from "@/lib/ai/schema";
import {
  readOpenFoodFactsRecord,
  type OpenFoodFactsRecord,
} from "@/lib/products/open-food-facts-record";
import { mergeOffProductWithAi } from "@/lib/scans/off-ai";

const record: OpenFoodFactsRecord = {
  barcode: "12345678",
  foodName: "Chocolate Chip Cookies",
  brand: "BrandCo",
  servingDescription: "1 cookie (25 g)",
  servingGrams: 25,
  basis: "PER_SERVING",
  calories: 120,
  proteinGrams: 1.5,
  carbsGrams: 17,
  fatsGrams: 6,
  fiberGrams: 0.5,
  sugarGrams: 9,
  sodiumMg: 80,
  ingredientsText: "wheat flour, sugar, palm oil",
  ingredients: ["wheat flour", "sugar", "palm oil"],
  offAllergens: ["wheat"],
  additives: ["E322"],
};

const analysis: AiNutrition = {
  foodName: "巧克力曲奇",
  brand: "BrandCo",
  servingDescription: "1 piece",
  servingGrams: 30,
  basis: "PER_SERVING",
  calories: 150,
  proteinGrams: 2,
  carbsGrams: 20,
  fatsGrams: 8,
  fiberGrams: 1,
  sugarGrams: 11,
  sodiumMg: 100,
  rating: "D",
  isProcessed: true,
  tags: ["餅乾", "高糖"],
  summary: "高糖零食。",
  healthInsight: "糖分偏高，建議控制份量。",
  ingredients: [
    { text: "Wheat Flour", localizedName: "小麥粉", plainName: "小麥粉", eNumber: null, confidence: 0.9 },
    { text: "sugar", localizedName: "糖", plainName: "糖", eNumber: null, confidence: 0.8 },
  ],
  micronutrients: [],
  alternatives: [{
    name: "燕麥餅乾",
    reason: "糖分較低",
    servingDescription: "1 片",
    calories: 100,
    proteinGrams: 2,
    carbsGrams: 15,
    fatsGrams: 4,
    sugarGrams: 5,
    fiberGrams: 2,
    sodiumMg: 60,
    ingredients: ["燕麥"],
  }],
  confidence: 0.73,
};

describe("Open Food Facts record parsing", () => {
  it("normalizes a stored snapshot payload", () => {
    expect(readOpenFoodFactsRecord(record)).toEqual(record);
  });

  it("keeps missing nutrients null and derives ingredients from the printed text", () => {
    const parsed = readOpenFoodFactsRecord({
      foodName: "Tea",
      ingredientsText: "water; tea leaves",
      calories: null,
    });
    expect(parsed.calories).toBeNull();
    expect(parsed.proteinGrams).toBeNull();
    expect(parsed.basis).toBe("PER_100G");
    expect(parsed.servingDescription).toBe("100 g");
    expect(parsed.ingredients).toEqual(["water", "tea leaves"]);
    expect(parsed.foodName).toBe("Tea");
  });

  it("falls back to the barcode name for malformed payloads", () => {
    expect(readOpenFoodFactsRecord({ barcode: "12345678" }).foodName).toBe("Product 12345678");
    expect(readOpenFoodFactsRecord(null).foodName).toBe("Product");
  });
});

describe("Open Food Facts AI merge", () => {
  it("keeps database nutrition facts and uses AI content for the rest", () => {
    const merged = mergeOffProductWithAi(record, analysis);
    expect(merged.foodName).toBe("巧克力曲奇");
    expect(merged.brand).toBe("BrandCo");
    expect(merged.servingDescription).toBe("1 cookie (25 g)");
    expect(merged.servingGrams).toBe(25);
    expect(merged.basis).toBe("PER_SERVING");
    expect(merged.calories).toBe(120);
    expect(merged.proteinGrams).toBe(1.5);
    expect(merged.carbsGrams).toBe(17);
    expect(merged.fatsGrams).toBe(6);
    expect(merged.fiberGrams).toBe(0.5);
    expect(merged.sugarGrams).toBe(9);
    expect(merged.sodiumMg).toBe(80);
    expect(merged.rating).toBe("D");
    expect(merged.summary).toBe("高糖零食。");
    expect(merged.healthInsight).toBe("糖分偏高，建議控制份量。");
    expect(merged.tags).toEqual(["餅乾", "高糖"]);
    expect(merged.alternatives).toEqual(analysis.alternatives);
    expect(merged.confidence).toBe(0.73);
    expect(merged.offAllergens).toEqual(["wheat"]);
  });

  it("never replaces a missing database nutrient with an AI estimate", () => {
    const merged = mergeOffProductWithAi({ ...record, calories: null, sodiumMg: null }, analysis);
    expect(merged.calories).toBeNull();
    expect(merged.sodiumMg).toBeNull();
  });

  it("keeps ingredient text verbatim and enriches it from matching AI entries", () => {
    const merged = mergeOffProductWithAi(record, analysis);
    expect(merged.ingredients).toEqual([
      { text: "wheat flour", localizedName: "小麥粉", plainName: "小麥粉", eNumber: null, confidence: 0.9 },
      { text: "sugar", localizedName: "糖", plainName: "糖", eNumber: null, confidence: 0.8 },
      { text: "palm oil", localizedName: null, plainName: null, eNumber: null, confidence: null },
    ]);
  });
});
