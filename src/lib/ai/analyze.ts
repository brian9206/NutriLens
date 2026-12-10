import "server-only";
import { getGeminiClient } from "@/lib/ai/client";
import { env } from "@/lib/env";
import { aiNutritionSchema } from "@/lib/ai/schema";
import { buildScanPrompt } from "@/lib/ai/prompt";
import { prepareImageForModel } from "@/lib/ai/image";
import type { Locale } from "@/lib/i18n/config";

export async function analyzeWithGemini(input: {
  /** The owning `MediaAsset`'s bytes, straight from its `data` bytea column. */
  media?: { data: Uint8Array; mimeType: string } | null;
  text?: string | null;
  ocrText?: string | null;
  barcode?: string | null;
  goal: string;
  diet: string;
  calorieTarget?: number;
  allergies: string[];
  /** Locale of the account that owns the scan; controls the language of AI prose. */
  language: Locale;
}) {
  const ai = getGeminiClient();
  const prompt = buildScanPrompt(input);
  const parts: ({ text: string } | { inlineData: { data: string; mimeType: string } })[] = [{ text: prompt }];
  if (input.media) {
    const bytes = Buffer.from(input.media.data);
    // The stored copy stays at 2048px for the UI; the model gets a smaller derivative so the
    // billed image tiles (and the failure rate under load) drop without losing legibility.
    parts.push({ inlineData: await prepareImageForModel(bytes, input.media.mimeType) });
  }
  const response = await ai.models.generateContent({
    model: env.GEMINI_MODEL,
    contents: [{ role: "user", parts }],
    // The prompt asks for up to 40 ingredients, 3 alternatives and 12 micronutrients on top of the
    // prose, so 1500 tokens truncated the JSON mid-object under load and JSON.parse threw. Leave
    // headroom: the model stops on its own (`finishReason: STOP`) well before this ceiling.
    config: { temperature: 0.1, maxOutputTokens: 4096, responseMimeType: "application/json" },
  });
  if (!response.text) throw new Error("EMPTY_AI_RESPONSE");
  // A truncated response cannot be parsed, and `responseMimeType: "application/json"` means the
  // text is already JSON: catch a cut-off payload here so the failure names the real cause.
  if (response.candidates?.[0]?.finishReason === "MAX_TOKENS") throw new Error("AI_RESPONSE_TRUNCATED");
  return aiNutritionSchema.parse(JSON.parse(response.text));
}
