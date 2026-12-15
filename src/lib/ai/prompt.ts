import { LANGUAGE_NAMES, type Locale } from "@/lib/i18n/config";

// Bump whenever the prompt or its localization rules change: the version is persisted on
// every scan, so historical rows stay attributable to the prompt that produced them.
export const PROMPT_VERSION = "scan-structured-v6";

export function buildScanPrompt(input: {
  goal: string;
  diet: string;
  calorieTarget?: number;
  allergies: string[];
  text?: string | null;
  ocrText?: string | null;
  barcode?: string | null;
  clarifications?: string[];
  language: Locale;
}) {
  const languageName = LANGUAGE_NAMES[input.language];
  return `You are a nutrition data extraction assistant. Analyze the supplied food image(s) and/or text.
Return only valid JSON matching this TypeScript-like shape:
{
 "foodName": string, "brand": string|null, "servingDescription": string, "servingGrams": number|null,
 "portionBasis": string, "estimationAssumptions": string,
 "basis": "PER_SERVING"|"PER_100G", "calories": number, "proteinGrams": number,
 "carbsGrams": number, "fatsGrams": number, "fiberGrams": number,
 "sugarGrams": number, "sodiumMg": number, "rating": "A+"|"A"|"B"|"C"|"D"|"E",
 "isProcessed": boolean|null, "tags": string[], "summary": string, "healthInsight": string,
 "ingredients": [{"text":string,"plainName":string|null,"eNumber":string|null,"confidence":number}],
 "micronutrients": [{"name":string,"amount":number|null,"unit":"mg"|"mcg"|"g","percentDailyValue":number|null}],
 "alternatives": [{"name":string,"reason":string,"servingDescription":string,"calories":number|null,"proteinGrams":number|null,"carbsGrams":number|null,"fatsGrams":number|null,"sugarGrams":number|null,"fiberGrams":number|null,"sodiumMg":number|null,"ingredients":string[]}],
 "confidence": number
}
Nutrient rules:
- calories, proteinGrams, carbsGrams, fatsGrams, fiberGrams, sugarGrams and sodiumMg are always numbers. Read them from the printed nutrition panel when the image shows one; otherwise estimate them for the serving you describe. Never return null for these seven fields and never leave one out: a null forces the whole entry to display as unavailable.
- 0 means the food truly contains none of that nutrient (for example protein in brewed tea). Use 0 only for a real zero, never as a stand-in for "I do not know"; estimate a plausible value instead.
- servingDescription, servingGrams and every nutrient describe the same serving. If the panel is printed per 100 g, set basis to PER_100G and keep the values as printed. Otherwise set basis to PER_SERVING and make sure the numbers match the serving you describe.
- Anchor portion estimation consistently: state concrete visual cues or container/reference proportions in portionBasis before calculating nutrients.
- Use consistent cooking assumptions in estimationAssumptions: unless heavy oil, deep-frying, or thick sauce is clearly visible, assume standard moderate/light home or casual preparation rather than adding large hidden oil amounts from specular highlights or camera angle shifts.
- Keep calories reasonably consistent with the estimated macros (protein ~4 kcal/g, carbs ~4 kcal/g, fat ~9 kcal/g).
- Sodium is mg; everything else in the top-level nutrients is grams. Micronutrient amounts may be null when the label does not print them.
- The rating is your estimated A+–E food quality grade, not official Nutri-Score. Do not diagnose or claim a food treats disease. Keep summary under 400 characters and healthInsight under 600, and portionBasis / estimationAssumptions concise (under 160 characters each). Return at most 3 alternatives (whose nutrients may be null), at most 40 ingredients, and micronutrients only when they are printed on the label (at most 12). Ingredients must come from visible label text when available. Lower confidence when camera angle, occlusion, lighting, or portion ambiguity makes the estimate uncertain.
Profile context: goal=${input.goal}; diet=${input.diet}; calorie target=${input.calorieTarget ?? "unknown"}; allergens to avoid=${input.allergies.join(", ") || "none"}.
Localization rules:
- Write these user-facing fields in ${languageName}: "summary", "healthInsight", "portionBasis", "estimationAssumptions", "tags", "alternatives[].name", "alternatives[].reason", "alternatives[].servingDescription".
- Write "foodName" in ${languageName} when it names a generic dish (for example a bowl of beef noodles). Keep brand names and packaged product names exactly as printed.
- Copy "brand", "ingredients[].text", "ingredients[].plainName", and every additive identifier (for example E621) verbatim from the image or label. Never translate, transliterate, or normalize them: they are matched against an allergen database keyed on the original text.
- Keep "basis", "rating", and every unit exactly as literal values from the shape above.
${input.clarifications?.length ? `User corrections (authoritative; override what the image appears to show):\n${input.clarifications.map((note) => `- ${note}`).join("\n")}\nRe-estimate the serving and every nutrient for what the user actually ate or drank. Keep portion size and food identity consistent with these corrections even when the photo suggests otherwise, and reflect the correction in estimationAssumptions.\n` : ""}${input.ocrText ? `User-corrected label OCR:\n${input.ocrText}\n` : ""}${input.text ? `Food description: ${input.text}\n` : ""}${input.barcode ? `Barcode: ${input.barcode}\n` : ""}`;
}
