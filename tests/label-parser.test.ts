import { describe, expect, it } from "vitest";
import { parseNutritionLabel } from "@/lib/nutrition/label-parser";

function parse(text: string, confidence: number | null = 90) {
  const parsed = parseNutritionLabel(text, confidence);
  if (!parsed) throw new Error(`expected a parsed label for: ${text.slice(0, 40)}`);
  return parsed;
}

const US_PANEL = `CHOCOLATE CHIP GRANOLA BAR
Nutrition Facts
Serving size 1 bar (40 g)
Amount per serving
Calories 190
Total Fat 7 g
Saturated Fat 1 g
Sodium 105 mg
Total Carbohydrate 28 g
Dietary Fiber 2 g
Total Sugars 9 g
Protein 4 g
Ingredients: whole grain oats, sugar, palm oil`;

const EU_PANEL = `Organic Muesli
Nutrition information
Typical values per 100 g
Energy 1520 kJ / 360 kcal
Fat 6.5 g
of which saturates 1.1 g
Carbohydrate 62 g
of which sugars 18 g
Fibre 8 g
Protein 9 g
Salt 0.1 g`;

const ZH_PANEL = `燕麥飲
營養標示
每一份量 250 毫升
熱量 120 大卡
蛋白質 3.5 公克
脂肪 2 公克
碳水化合物 22 公克
糖 9 公克
膳食纖維 2 公克
鈉 60 毫克`;

describe("label parsing without the model", () => {
  it("reads a US nutrition facts panel per serving", () => {
    const parsed = parse(US_PANEL, 92);
    expect(parsed).toMatchObject({
      foodName: "CHOCOLATE CHIP GRANOLA BAR",
      basis: "PER_SERVING",
      servingDescription: "40 g",
      servingGrams: 40,
      calories: 190,
      proteinGrams: 4,
      carbsGrams: 28,
      fatsGrams: 7,
      fiberGrams: 2,
      sugarGrams: 9,
      sodiumMg: 105,
    });
    expect(parsed.confidence).toBeGreaterThan(0.8);
  });

  it("ignores saturated fat when reading total fat", () => {
    expect(parse(US_PANEL).fatsGrams).toBe(7);
    expect(parse(EU_PANEL).fatsGrams).toBe(6.5);
  });

  it("reads a per-100g table and derives sodium from salt", () => {
    const parsed = parse(EU_PANEL);
    expect(parsed).toMatchObject({
      foodName: "Organic Muesli",
      basis: "PER_100G",
      servingDescription: "100 g",
      servingGrams: null,
      calories: 360,
      proteinGrams: 9,
      carbsGrams: 62,
      fatsGrams: 6.5,
      fiberGrams: 8,
      sugarGrams: 18,
    });
    // 0.1 g salt = 40 mg sodium.
    expect(parsed.sodiumMg).toBe(40);
  });

  it("converts a kJ-only energy row and skips 'calories from fat'", () => {
    const parsed = parse(`Greek Yogurt
Nutrition Facts
Calories from Fat 20
Energy 900 kJ
Protein 10 g
Carbohydrate 4 g`);
    expect(parsed.calories).toBe(215);
    expect(parsed.fatsGrams).toBeNull();
  });

  it("reads a Traditional Chinese panel", () => {
    const parsed = parse(ZH_PANEL, 80);
    expect(parsed).toMatchObject({
      foodName: "燕麥飲",
      basis: "PER_SERVING",
      servingDescription: "250 ml",
      servingGrams: 250,
      calories: 120,
      proteinGrams: 3.5,
      carbsGrams: 22,
      fatsGrams: 2,
      fiberGrams: 2,
      sugarGrams: 9,
      sodiumMg: 60,
    });
  });

  it("returns null for text that is not a nutrition panel", () => {
    expect(parseNutritionLabel("banana bread recipe\nmix well and bake", 90)).toBeNull();
    expect(parseNutritionLabel("", 90)).toBeNull();
  });

  it("returns null instead of guessing when the OCR confidence is low", () => {
    expect(parseNutritionLabel(US_PANEL, 41)).toBeNull();
  });

  it("never coerces unreadable values to zero", () => {
    const parsed = parse(`Power Crunch Bar
Calories 300
Protein 250 g
Carbohydrate 60 g
Total Fat 220 g`);
    expect(parsed.calories).toBe(300);
    expect(parsed.carbsGrams).toBe(60);
    expect(parsed.proteinGrams).toBeNull();
    expect(parsed.fatsGrams).toBeNull();
  });
});
