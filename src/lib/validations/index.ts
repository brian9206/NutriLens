import { z } from "zod";
import { MEAL_VALUES } from "@/lib/diary/edit";
import { MAX_CLARIFICATION_LENGTH } from "@/lib/scans/clarify";

export const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD").refine((value) => {
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}, "Use a real date (YYYY-MM-DD)");
export const mutationId = z.string().uuid();
export const timezoneSchema = z.string().min(1).max(80).refine((timezone) => {
  try {
    new Intl.DateTimeFormat("en", { timeZone: timezone });
    return true;
  } catch {
    return false;
  }
}, "Use a valid timezone");
// Supported UI locales. Kept in sync with LOCALES in src/lib/i18n/config.ts; the API
// rejects anything else so a bad client cannot persist an unusable locale.
export const localeSchema = z.enum(["en", "zh-TW"]);

// Prisma models default to `cuid()`, but media assets were once created with `crypto.randomUUID()`
// (and any already-stored rows keep their UUID). Accept both formats so valid ids are never rejected.
export const entityId = z.union([z.string().cuid(), z.string().uuid()]);

export const onboardingSchema = z.object({
  name: z.string().trim().min(1).max(80),
  goal: z.enum(["WEIGHT_LOSS", "MUSCLE_GAIN", "GENERAL_HEALTH", "ATHLETIC"]),
  diet: z.enum(["OMNIVORE", "VEGETARIAN", "VEGAN", "GLUTEN_FREE", "KETO", "PLANT_BASED"]),
  age: z.coerce.number().int().min(15).max(80),
  weightKg: z.coerce.number().min(35).max(200),
  heightCm: z.coerce.number().min(140).max(220),
  bodyFatPct: z.number().min(3).max(60).nullable().optional(),
  activityLevel: z.enum(["SEDENTARY", "LIGHT", "MODERATE", "ACTIVE", "VERY_ACTIVE"]),
  timezone: timezoneSchema,
  calories: z.coerce.number().int().min(1).max(20000),
  proteinGrams: z.coerce.number().min(0).max(2000),
  carbsGrams: z.coerce.number().min(0).max(2000),
  fatsGrams: z.coerce.number().min(0).max(2000),
  hydrationMl: z.coerce.number().int().min(1).max(20000),
  allergyIds: z.array(z.string()).default([]),
  aiConsent: z.literal(true),
  offlineCache: z.boolean().default(false),
});

export const profileSchema = z.object({
  name: z.string().trim().min(1).max(80),
  goal: onboardingSchema.shape.goal,
  diet: onboardingSchema.shape.diet,
  age: onboardingSchema.shape.age,
  weightKg: onboardingSchema.shape.weightKg,
  heightCm: onboardingSchema.shape.heightCm,
  bodyFatPct: onboardingSchema.shape.bodyFatPct,
  activityLevel: onboardingSchema.shape.activityLevel,
  timezone: timezoneSchema,
  version: z.coerce.number().int().positive(),
  allergyIds: z.array(z.string()),
});

export const scanCreateSchema = z.object({
  clientMutationId: mutationId,
  source: z.enum(["IMAGE", "TEXT", "BARCODE"]),
  mediaId: entityId.optional(),
  textInput: z.string().trim().min(2).max(2000).optional(),
  barcode: z.string().regex(/^\d{8,14}$/).optional(),
}).superRefine((value, ctx) => {
  if (value.source === "IMAGE" && !value.mediaId && !value.barcode) {
    ctx.addIssue({ code: "custom", path: ["mediaId"], message: "An image is required." });
  }
  if (value.source === "TEXT" && !value.textInput) {
    ctx.addIssue({ code: "custom", path: ["textInput"], message: "Describe the food." });
  }
  if (value.source === "BARCODE" && !value.barcode) {
    ctx.addIssue({ code: "custom", path: ["barcode"], message: "A barcode is required." });
  }
});

export const scanClarifySchema = z.object({
  clarification: z.string().trim().min(2).max(MAX_CLARIFICATION_LENGTH),
});

export const foodLogCreateSchema = z.object({
  clientMutationId: mutationId,
  consumedAt: z.string().datetime(),
  timezone: timezoneSchema,
  meal: z.enum(MEAL_VALUES),
  servingQuantity: z.coerce.number().positive().max(100).optional(),
  consumedGrams: z.coerce.number().positive().max(10000).optional(),
  /** "Log again": copy an existing entry's snapshot instead of retyping it. */
  duplicateOf: entityId.optional(),
  manual: z.object({
    foodName: z.string().trim().min(1).max(160),
    servingDescription: z.string().trim().min(1).max(120),
    calories: z.number().min(0).max(100000),
    proteinGrams: z.number().min(0).max(2000).optional(),
    carbsGrams: z.number().min(0).max(2000).optional(),
    fatsGrams: z.number().min(0).max(2000).optional(),
    fiberGrams: z.number().min(0).max(2000).optional(),
    sugarGrams: z.number().min(0).max(2000).optional(),
    sodiumMg: z.number().min(0).max(1000000).optional(),
  }).optional(),
}).superRefine((value, ctx) => {
  // Scans do not appear here: a completed scan auto-creates its entry. Only two sources remain.
  if (Boolean(value.duplicateOf) === Boolean(value.manual)) {
    ctx.addIssue({ code: "custom", path: ["manual"], message: "Provide either a manual entry or an entry to copy." });
  }
});

// `z.coerce.number()` maps "" and null to 0, which would silently invent a zero where the user
// meant "unknown". Blank, null, and omitted all mean unavailable here.
const nullableNutrient = (max: number) =>
  z.preprocess((value) => {
    if (value === "" || value === null) return null;
    if (typeof value === "string") return Number(value);
    return value;
  }, z.number().min(0).max(max).nullable().optional());

export const foodLogUpdateSchema = z.object({
  version: z.number().int().positive(),
  foodName: z.string().trim().min(1).max(160).optional(),
  servingDescription: z.string().trim().min(1).max(120).optional(),
  meal: z.enum(MEAL_VALUES).optional(),
  consumedAt: z.string().datetime().optional(),
  timezone: timezoneSchema.optional(),
  servingQuantity: z.coerce.number().positive().max(100).optional(),
  consumedGrams: z.coerce.number().positive().max(10000).optional(),
  calories: nullableNutrient(100000),
  proteinGrams: nullableNutrient(2000),
  carbsGrams: nullableNutrient(2000),
  fatsGrams: nullableNutrient(2000),
  fiberGrams: nullableNutrient(2000),
  sugarGrams: nullableNutrient(2000),
  sodiumMg: nullableNutrient(1000000),
});

export const hydrationCreateSchema = z.object({
  clientMutationId: mutationId,
  amountMl: z.coerce.number().int().min(1).max(5000),
  consumedAt: z.string().datetime(),
  timezone: timezoneSchema,
});

export const preferencesSchema = z.object({
  waterTracking: z.boolean(),
  offlineCache: z.boolean(),
});

export const shareCreateSchema = z.object({
  expiresInHours: z.coerce.number().int().min(1).max(720).default(168),
  // The diary entry the link should show; the scan supplies the photo and the analysis.
  entryId: z.string().min(1).optional(),
});
