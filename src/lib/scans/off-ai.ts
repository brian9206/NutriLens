import type { AiNutrition } from "@/lib/ai/schema";
import type { OpenFoodFactsRecord } from "@/lib/products/open-food-facts-record";

export function mergeOffProductWithAi(
  record: OpenFoodFactsRecord,
  analysis: AiNutrition,
): AiNutrition & { offAllergens: string[] } {
  const byText = new Map<string, AiNutrition["ingredients"][number]>();
  for (const ingredient of analysis.ingredients) {
    const key = ingredient.text.trim().toLowerCase();
    if (key && !byText.has(key)) byText.set(key, ingredient);
  }

  const ingredients = record.ingredients.length > 0
    ? record.ingredients.map((text) => {
        const match = byText.get(text.trim().toLowerCase());
        return {
          text,
          localizedName: match?.localizedName ?? null,
          plainName: match?.plainName ?? null,
          eNumber: match?.eNumber ?? null,
          confidence: match?.confidence ?? null,
        };
      })
    : analysis.ingredients;

  return {
    foodName: analysis.foodName,
    brand: record.brand,
    servingDescription: record.servingDescription,
    servingGrams: record.servingGrams,
    basis: record.basis,
    calories: record.calories,
    proteinGrams: record.proteinGrams,
    carbsGrams: record.carbsGrams,
    fatsGrams: record.fatsGrams,
    fiberGrams: record.fiberGrams,
    sugarGrams: record.sugarGrams,
    sodiumMg: record.sodiumMg,
    rating: analysis.rating,
    isProcessed: analysis.isProcessed ?? null,
    tags: analysis.tags,
    summary: analysis.summary,
    healthInsight: analysis.healthInsight,
    ingredients,
    micronutrients: analysis.micronutrients,
    alternatives: analysis.alternatives,
    confidence: analysis.confidence,
    offAllergens: record.offAllergens,
  };
}
