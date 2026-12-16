import "server-only";
import { getGeminiClient, getOpenAIClient } from "@/lib/ai/client";
import { aiProviders } from "@/lib/env";
import { parseAiNutritionResponse, type AiNutrition } from "@/lib/ai/schema";
import { buildScanPrompt } from "@/lib/ai/prompt";
import { prepareImageForModel } from "@/lib/ai/image";
import { withProviderFailover, type AiProvider } from "@/lib/ai/providers";
import type { Locale } from "@/lib/i18n/config";
import type { OpenFoodFactsRecord } from "@/lib/products/open-food-facts-record";

export type AiAnalysisInput = {
  /** The owning `MediaAsset`'s bytes, straight from its `data` bytea column. */
  media?: { data: Uint8Array; mimeType: string } | null;
  text?: string | null;
  ocrText?: string | null;
  barcode?: string | null;
  offProduct?: OpenFoodFactsRecord | null;
  /** User notes that re-estimate a previous result; all of them are sent to the model. */
  clarifications?: string[];
  goal: string;
  diet: string;
  calorieTarget?: number;
  allergies: string[];
  /** Locale of the account that owns the scan; controls the language of AI prose. */
  language: Locale;
};

type PreparedImage = { data: string; mimeType: string };

async function analyzeWithGemini(provider: AiProvider, prompt: string, image: PreparedImage | null) {
  const parts: ({ text: string } | { inlineData: PreparedImage })[] = [{ text: prompt }];
  if (image) parts.push({ inlineData: image });
  const response = await getGeminiClient(provider).models.generateContent({
    model: provider.model,
    contents: [{ role: "user", parts }],
    // The prompt asks for up to 40 ingredients, 3 alternatives and 12 micronutrients on top of the
    // prose, so 1500 tokens truncated the JSON mid-object under load and JSON.parse threw. Leave
    // headroom: the model stops on its own (`finishReason: STOP`) well before this ceiling.
    config: { temperature: provider.temperature, maxOutputTokens: 4096, responseMimeType: "application/json" },
  });
  return parseAiNutritionResponse(response.text, response.candidates?.[0]?.finishReason === "MAX_TOKENS");
}

async function analyzeWithOpenAI(provider: AiProvider, prompt: string, image: PreparedImage | null) {
  const content: (
    | { type: "input_text"; text: string }
    | { type: "input_image"; image_url: string; detail: "auto" }
  )[] = [{ type: "input_text", text: prompt }];
  if (image) {
    content.push({
      type: "input_image",
      image_url: `data:${image.mimeType};base64,${image.data}`,
      detail: "auto",
    });
  }
  const response = await getOpenAIClient(provider).responses.create({
    model: provider.model,
    input: [{ role: "user", content }],
    max_output_tokens: 4096,
    temperature: provider.temperature,
    store: false,
    text: { format: { type: "json_object" } },
  });
  return parseAiNutritionResponse(
    response.output_text,
    response.status === "incomplete" && response.incomplete_details?.reason === "max_output_tokens",
  );
}

export async function analyzeWithAI(input: AiAnalysisInput): Promise<{
  analysis: AiNutrition;
  provider: AiProvider;
}> {
  const prompt = buildScanPrompt(input);
  let image: PreparedImage | null = null;
  if (input.media) {
    // The stored copy stays at 2048px for the UI; the model gets a smaller derivative so the
    // billed image tiles (and the failure rate under load) drop without losing legibility.
    image = await prepareImageForModel(Buffer.from(input.media.data), input.media.mimeType);
  }

  const { result, provider } = await withProviderFailover(aiProviders, (candidate) => {
    return candidate.type === "openai"
      ? analyzeWithOpenAI(candidate, prompt, image)
      : analyzeWithGemini(candidate, prompt, image);
  }, {
    onFailure: (candidate, error) => {
      console.warn(
        `[ai] provider ${candidate.index} (${candidate.type}/${candidate.model}) failed`,
        error instanceof Error ? error.message : "unknown",
      );
    },
  });
  return { analysis: result, provider };
}
