import { describe, expect, it, vi } from "vitest";
import { parseAiProviders, providerOrder, withProviderFailover, type AiProvider } from "@/lib/ai/providers";
import { aiNutritionSchema, parseAiNutritionResponse } from "@/lib/ai/schema";
import { provenanceLabel } from "@/lib/i18n/labels";
import type { Translator } from "@/lib/i18n/t";

const provider = (index: number, type: AiProvider["type"] = "gemini"): AiProvider => ({
  index,
  type,
  apiKey: `key-${index}`,
  model: `model-${index}`,
  alias: `Alias ${index}`,
  temperature: 0.1,
  timeoutSeconds: 60,
});

function analysis(foodName = "Chicken rice") {
  return {
    foodName,
    servingDescription: "1 bowl",
    basis: "PER_SERVING",
    calories: 500,
    rating: "B",
    summary: "A meal.",
    healthInsight: "Balanced.",
    confidence: 0.8,
  };
}

describe("AI provider configuration", () => {
  it("loads the requested OpenAI and Gemini providers", () => {
    const providers = parseAiProviders({
      AI_PROVIDER_COUNT: "2",
      AI_PROVIDER_1_TYPE: "openai",
      AI_PROVIDER_1_BASE_URL: "https://api.openai.com/v1",
      AI_PROVIDER_1_API_KEY: "sk-openai",
      AI_PROVIDER_1_MODEL: "gpt-6.1-terra",
      AI_PROVIDER_1_ALIAS: "GPT Terra",
      AI_PROVIDER_1_TEMPERATURE: "0.4",
      AI_PROVIDER_2_TYPE: "gemini",
      AI_PROVIDER_2_API_KEY: "sk-gemini",
      AI_PROVIDER_2_MODEL: "gemini-3.5-flash-lite",
    });

    expect(providers).toEqual([
      {
        index: 1,
        type: "openai",
        baseUrl: "https://api.openai.com/v1",
        apiKey: "sk-openai",
        model: "gpt-6.1-terra",
        alias: "GPT Terra",
        proxyUrl: undefined,
        temperature: 0.4,
        timeoutSeconds: 60,
      },
      {
        index: 2,
        type: "gemini",
        baseUrl: undefined,
        apiKey: "sk-gemini",
        model: "gemini-3.5-flash-lite",
        alias: "gemini-3.5-flash-lite",
        proxyUrl: undefined,
        temperature: 0.1,
        timeoutSeconds: 60,
      },
    ]);
  });

  it("defaults OpenAI to the official API and keeps optional per-provider settings", () => {
    const [openai] = parseAiProviders({
      AI_PROVIDER_COUNT: "1",
      AI_PROVIDER_1_TYPE: "openai",
      AI_PROVIDER_1_API_KEY: "sk-openai",
      AI_PROVIDER_1_MODEL: "gpt-6.1-terra",
      AI_PROVIDER_1_PROXY_URL: "http://127.0.0.1:8877",
    });
    expect(openai.baseUrl).toBe("https://api.openai.com/v1");
    expect(openai.alias).toBe("gpt-6.1-terra");
    expect(openai.proxyUrl).toBe("http://127.0.0.1:8877");
    expect(openai.temperature).toBe(0.1);
    expect(openai.timeoutSeconds).toBe(60);
  });

  it("reads a per-provider timeout in seconds", () => {
    const [openai] = parseAiProviders({
      AI_PROVIDER_COUNT: "1",
      AI_PROVIDER_1_TYPE: "openai",
      AI_PROVIDER_1_API_KEY: "sk-openai",
      AI_PROVIDER_1_MODEL: "gpt-6.1-terra",
      AI_PROVIDER_1_TIMEOUT: "90",
    });
    expect(openai.timeoutSeconds).toBe(90);
  });

  it("rejects malformed provider timeouts", () => {
    for (const timeout of ["0", "-5", "hot", "601"]) {
      expect(() => parseAiProviders({
        AI_PROVIDER_COUNT: "1",
        AI_PROVIDER_1_TYPE: "gemini",
        AI_PROVIDER_1_API_KEY: "key",
        AI_PROVIDER_1_MODEL: "model",
        AI_PROVIDER_1_TIMEOUT: timeout,
      })).toThrow(/AI_PROVIDER_1_TIMEOUT/);
    }
  });

  it("leaves AI disabled without a count or with an explicit zero", () => {
    expect(parseAiProviders({ GEMINI_API_KEY: "legacy-key" })).toEqual([]);
    expect(parseAiProviders({ AI_PROVIDER_COUNT: "0" })).toEqual([]);
  });

  it("rejects incomplete, unknown, or malformed provider settings", () => {
    expect(() => parseAiProviders({ AI_PROVIDER_COUNT: "two" })).toThrow(/AI_PROVIDER_COUNT/);
    expect(() => parseAiProviders({
      AI_PROVIDER_COUNT: "1",
      AI_PROVIDER_1_TYPE: "anthropic",
      AI_PROVIDER_1_API_KEY: "key",
      AI_PROVIDER_1_MODEL: "model",
    })).toThrow(/AI_PROVIDER_1_TYPE/);
    expect(() => parseAiProviders({
      AI_PROVIDER_COUNT: "2",
      AI_PROVIDER_1_TYPE: "gemini",
      AI_PROVIDER_1_API_KEY: "key",
      AI_PROVIDER_1_MODEL: "model",
    })).toThrow(/AI_PROVIDER_2_API_KEY/);
    expect(() => parseAiProviders({
      AI_PROVIDER_COUNT: "1",
      AI_PROVIDER_1_TYPE: "gemini",
      AI_PROVIDER_1_API_KEY: "key",
      AI_PROVIDER_1_MODEL: "model",
      AI_PROVIDER_1_BASE_URL: "ftp://example.com",
    })).toThrow(/AI_PROVIDER_1_BASE_URL/);
    expect(() => parseAiProviders({
      AI_PROVIDER_COUNT: "1",
      AI_PROVIDER_1_TYPE: "gemini",
      AI_PROVIDER_1_API_KEY: "key",
      AI_PROVIDER_1_MODEL: "model",
      AI_PROVIDER_1_TEMPERATURE: "3",
    })).toThrow(/AI_PROVIDER_1_TEMPERATURE/);
    expect(() => parseAiProviders({
      AI_PROVIDER_COUNT: "1",
      AI_PROVIDER_1_TYPE: "gemini",
      AI_PROVIDER_1_API_KEY: "key",
      AI_PROVIDER_1_MODEL: "model",
      AI_PROVIDER_1_TEMPERATURE: "hot",
    })).toThrow(/AI_PROVIDER_1_TEMPERATURE/);
  });
});

describe("AI provider failover", () => {
  it("uses the random value to choose the first provider", () => {
    const providers = [provider(1), provider(2), provider(3)];
    expect(providerOrder(providers, () => 0).map((item) => item.index)).toEqual([2, 3, 1]);
    expect(providerOrder(providers, () => 0.999).map((item) => item.index)).toEqual([1, 2, 3]);
  });

  it("stops after the first successful provider", async () => {
    const attempt = vi.fn(async (candidate: AiProvider) => candidate.model);
    const result = await withProviderFailover([provider(1), provider(2)], attempt, { random: () => 0.999 });
    expect(result.provider.index).toBe(1);
    expect(result.result).toBe("model-1");
    expect(attempt).toHaveBeenCalledTimes(1);
  });

  it("retries another provider after a failure", async () => {
    const failures: number[] = [];
    const attempt = vi.fn(async (candidate: AiProvider) => {
      if (candidate.index === 1) throw new Error("provider unavailable");
      return candidate.model;
    });

    const result = await withProviderFailover([provider(1), provider(2)], attempt, {
      random: () => 0.999,
      onFailure: (candidate) => failures.push(candidate.index),
    });

    expect(attempt.mock.calls.map(([candidate]) => candidate.index)).toEqual([1, 2]);
    expect(failures).toEqual([1]);
    expect(result.provider.index).toBe(2);
  });

  it("tries every provider once only after all fail", async () => {
    const attempt = vi.fn(async (candidate: AiProvider) => {
      void candidate;
      throw new Error("failed");
    });
    await expect(withProviderFailover([provider(1), provider(2), provider(3)], attempt)).rejects.toMatchObject({
      name: "AggregateError",
      message: "ALL_AI_PROVIDERS_FAILED",
    });
    expect(attempt).toHaveBeenCalledTimes(3);
    expect(new Set(attempt.mock.calls.map(([candidate]) => candidate.index))).toEqual(new Set([1, 2, 3]));
  });

  it("fails over when one provider returns malformed or invalid analysis", async () => {
    const attempt = vi.fn(async (candidate: AiProvider) => {
      if (candidate.index === 1) return parseAiNutritionResponse("{not json");
      return parseAiNutritionResponse(JSON.stringify(analysis("Fallback meal")));
    });

    const result = await withProviderFailover([provider(1), provider(2)], attempt, { random: () => 0.999 });
    expect(result.provider.index).toBe(2);
    expect(result.result.foodName).toBe("Fallback meal");
    expect(attempt).toHaveBeenCalledTimes(2);
  });

  it("reports AI as unconfigured when there are no providers", async () => {
    await expect(withProviderFailover([], async () => analysis())).rejects.toThrow("AI_NOT_CONFIGURED");
  });
});

describe("shared model response parsing", () => {
  it("rejects empty, truncated, malformed, and schema-invalid output", () => {
    expect(() => parseAiNutritionResponse(undefined)).toThrow("EMPTY_AI_RESPONSE");
    expect(() => parseAiNutritionResponse("{}", true)).toThrow("AI_RESPONSE_TRUNCATED");
    expect(() => parseAiNutritionResponse("{not json")).toThrow(SyntaxError);
    expect(() => parseAiNutritionResponse(JSON.stringify({ foodName: "" }))).toThrow();
  });

  it("parses valid output", () => {
    expect(aiNutritionSchema.parse(analysis()).calories).toBe(500);
    expect(parseAiNutritionResponse(JSON.stringify(analysis("Soup"))).foodName).toBe("Soup");
  });
});

describe("scan detail provenance label", () => {
  const t: Translator = (key) => key;

  it("uses the model alias for AI estimates", () => {
    expect(provenanceLabel("AI_ESTIMATE", t, "GPT Terra")).toBe("GPT Terra");
  });

  it("keeps the translated AI label when no alias is available", () => {
    expect(provenanceLabel("AI_ESTIMATE", t, null)).toBe("provenance.aiEstimate");
  });

  it("does not replace provenance labels for non-AI sources", () => {
    expect(provenanceLabel("FOOD_DATABASE", t, "GPT Terra")).toBe("provenance.foodDatabase");
  });
});
