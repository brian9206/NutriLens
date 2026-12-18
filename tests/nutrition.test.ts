import { describe, expect, it } from "vitest";
import { calculateCalorieTarget, calculateHydrationTarget, calculateMacroTargets, calorieMethodFor, matchAllergens, scaleNutrients } from "@/lib/nutrition/calculations";

describe("calorie targets", () => {
  it("preserves the documented generic formula", () => {
    expect(calculateCalorieTarget(70, 170, 25, "MODERATE")).toBe(2546);
    expect(calculateCalorieTarget(70, 170, 22, "LIGHT")).toBe(2279);
  });

  it("uses Katch-McArdle when body fat is provided", () => {
    expect(calculateCalorieTarget(70, 170, 25, "MODERATE", 20)).toBe(2448);
    expect(calculateCalorieTarget(70, 150, 40, "MODERATE", 20)).toBe(2448);
  });

  it("falls back to Mifflin when body fat is missing or invalid", () => {
    expect(calculateCalorieTarget(70, 170, 25, "MODERATE", null)).toBe(2546);
    expect(calculateCalorieTarget(70, 170, 25, "MODERATE", 0)).toBe(2546);
    expect(calculateCalorieTarget(70, 170, 25, "MODERATE", 100)).toBe(2546);
  });

  it("reports which formula applies", () => {
    expect(calorieMethodFor(20)).toBe("katch-mcardle-v1");
    expect(calorieMethodFor(null)).toBe("mifflin-generic-v1");
    expect(calorieMethodFor(undefined)).toBe("mifflin-generic-v1");
    expect(calorieMethodFor(0)).toBe("mifflin-generic-v1");
  });
});

describe("macro and hydration suggestions", () => {
  it("suggests a balanced 20/50/30 split in whole grams", () => {
    expect(calculateMacroTargets(1940)).toEqual({ proteinGrams: 97, carbsGrams: 243, fatsGrams: 65 });
    expect(calculateMacroTargets(2546)).toEqual({ proteinGrams: 127, carbsGrams: 318, fatsGrams: 85 });
  });

  it("suggests hydration from body weight", () => {
    expect(calculateHydrationTarget(70)).toBe(2450);
    expect(calculateHydrationTarget(82.5)).toBe(2888);
  });
});

describe("nutrient scaling", () => {
  it("scales fractional servings precisely", () => {
    expect(scaleNutrients({ calories: 200, proteinGrams: 10 }, "PER_SERVING", 1.5).calories).toBe(300);
  });
  it("scales per 100g by consumed grams", () => {
    expect(scaleNutrients({ calories: 250, fatsGrams: 10 }, "PER_100G", undefined, 30)).toEqual(expect.objectContaining({ calories: 75, fatsGrams: 3 }));
  });
  it("preserves unknown values", () => {
    expect(scaleNutrients({ calories: null, proteinGrams: 5 }, "PER_SERVING", 2).calories).toBeNull();
  });
});

describe("deterministic allergen matching", () => {
  it("finds synonyms and ignores unselected allergens", () => {
    expect(matchAllergens(["whey protein", "almond"], ["milk"])).toEqual(["milk"]);
  });
  it("does not treat absent ingredient data as safe evidence", () => {
    expect(matchAllergens([], ["milk"])).toEqual([]);
  });
});
