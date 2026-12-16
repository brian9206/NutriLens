import { z } from "zod";

const nullableNumber = z.number().finite().nonnegative().nullable();
// The prompt asks the model for real numbers in the core nutrients, but the parser must never
// punish a partially-obedient answer: the model still drops keys it has no estimate for — most
// often inside `alternatives[]`, where the nutrients are secondary copy. A missing key is rejected
// by `.nullable()`, and one rejected key fails the whole parse: the scan is marked FAILED and every
// value the model did read is discarded. Treat an omitted nutrient exactly like an explicit `null`
// (unavailable) instead; 0 is still only ever a value the model sent.
const nutrient = nullableNumber.default(null);

export const aiNutritionSchema = z.object({
  foodName: z.string().trim().min(1).max(160),
  brand: z.string().max(120).nullable().optional(),
  servingDescription: z.string().trim().min(1).max(120),
  servingGrams: nullableNumber.optional(),
  basis: z.enum(["PER_SERVING", "PER_100G"]),
  calories: nutrient,
  proteinGrams: nutrient,
  carbsGrams: nutrient,
  fatsGrams: nutrient,
  fiberGrams: nutrient,
  sugarGrams: nutrient,
  sodiumMg: nutrient,
  rating: z.enum(["A+", "A", "B", "C", "D", "E"]),
  isProcessed: z.boolean().nullable().optional(),
  tags: z.array(z.string().max(40)).max(8).default([]),
  summary: z.string().max(1200),
  healthInsight: z.string().max(2000),
  ingredients: z.array(z.object({
    text: z.string().min(1).max(120),
    localizedName: z.string().max(160).nullable().optional(),
    plainName: z.string().max(160).nullable().optional(),
    eNumber: z.string().max(20).nullable().optional(),
    confidence: z.number().min(0).max(1).nullable().optional(),
  })).max(100).default([]),
  micronutrients: z.array(z.object({
    name: z.string().min(1).max(80),
    amount: nutrient,
    unit: z.enum(["mg", "mcg", "g"]),
    percentDailyValue: z.number().nonnegative().nullable().optional(),
  })).max(60).default([]),
  alternatives: z.array(z.object({
    name: z.string().min(1).max(160),
    reason: z.string().min(1).max(400),
    servingDescription: z.string().min(1).max(120),
    calories: nutrient,
    proteinGrams: nutrient,
    carbsGrams: nutrient,
    fatsGrams: nutrient,
    sugarGrams: nutrient,
    fiberGrams: nutrient,
    sodiumMg: nutrient,
    ingredients: z.array(z.string().max(120)).default([]),
  })).max(8).default([]),
  confidence: z.number().min(0).max(1),
});

export type AiNutrition = z.infer<typeof aiNutritionSchema>;

/** Shared parsing for every provider so malformed output fails over in the same way. */
export function parseAiNutritionResponse(text: string | null | undefined, truncated = false): AiNutrition {
  if (truncated) throw new Error("AI_RESPONSE_TRUNCATED");
  if (!text) throw new Error("EMPTY_AI_RESPONSE");
  return aiNutritionSchema.parse(JSON.parse(text));
}
