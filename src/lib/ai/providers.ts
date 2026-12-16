import { z } from "zod";

const httpUrl = z.string().trim().url().refine((value) => {
  const protocol = new URL(value).protocol;
  return protocol === "http:" || protocol === "https:";
}, "must use http:// or https://");

const providerSchema = z.object({
  TYPE: z.enum(["openai", "gemini"]),
  API_KEY: z.string().trim().min(1),
  MODEL: z.string().trim().min(1),
  ALIAS: z.string().trim().min(1).optional(),
  BASE_URL: httpUrl.optional(),
  PROXY_URL: httpUrl.optional(),
  TEMPERATURE: z.coerce.number().min(0).max(2).optional(),
  TIMEOUT: z.coerce.number().int().positive().max(600).optional(),
});

export type AiProvider = {
  index: number;
  type: "openai" | "gemini";
  apiKey: string;
  model: string;
  /** Display name for the scan, defaulting to the model when no alias is configured. */
  alias: string;
  baseUrl?: string;
  proxyUrl?: string;
  /** Sampling temperature passed to the model; defaults to 0.1 for stable JSON output. */
  temperature: number;
  /** Per-call request timeout in seconds, from `AI_PROVIDER_<n>_TIMEOUT`; defaults to 60. */
  timeoutSeconds: number;
};

type EnvSource = Record<string, string | undefined>;

function optional(source: EnvSource, key: string) {
  const value = source[key]?.trim();
  return value || undefined;
}

/**
 * Parses `AI_PROVIDER_COUNT` and the indexed provider settings. There is deliberately no
 * fallback to the old `GEMINI_*` variables: deployments must migrate to the indexed form,
 * and an absent count leaves AI disabled rather than silently reviving an old credential.
 */
export function parseAiProviders(source: EnvSource): AiProvider[] {
  const rawCount = optional(source, "AI_PROVIDER_COUNT");
  if (rawCount === undefined) return [];
  if (!/^\d+$/.test(rawCount)) throw new Error("AI_PROVIDER_COUNT must be a non-negative integer");

  const count = Number(rawCount);
  return Array.from({ length: count }, (_, offset) => {
    const index = offset + 1;
    const prefix = `AI_PROVIDER_${index}`;
    const parsed = providerSchema.safeParse({
      TYPE: optional(source, `${prefix}_TYPE`),
      API_KEY: optional(source, `${prefix}_API_KEY`),
      MODEL: optional(source, `${prefix}_MODEL`),
      ALIAS: optional(source, `${prefix}_ALIAS`),
      BASE_URL: optional(source, `${prefix}_BASE_URL`),
      PROXY_URL: optional(source, `${prefix}_PROXY_URL`),
      TEMPERATURE: optional(source, `${prefix}_TEMPERATURE`),
      TIMEOUT: optional(source, `${prefix}_TIMEOUT`),
    });
    if (!parsed.success) {
      const details = parsed.error.issues
        .map((issue) => `${prefix}_${issue.path.join("_")}: ${issue.message}`)
        .join("; ");
      throw new Error(`Invalid AI provider configuration: ${details}`);
    }
    const provider = parsed.data;
    return {
      index,
      type: provider.TYPE,
      apiKey: provider.API_KEY,
      model: provider.MODEL,
      alias: provider.ALIAS ?? provider.MODEL,
      baseUrl: provider.BASE_URL ?? (provider.TYPE === "openai" ? "https://api.openai.com/v1" : undefined),
      proxyUrl: provider.PROXY_URL,
      temperature: provider.TEMPERATURE ?? 0.1,
      timeoutSeconds: provider.TIMEOUT ?? 60,
    };
  });
}

export function providerOrder(providers: readonly AiProvider[], random: () => number = Math.random) {
  const ordered = [...providers];
  for (let index = ordered.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    [ordered[index], ordered[swap]] = [ordered[swap], ordered[index]];
  }
  return ordered;
}

/** Runs one application-level attempt per provider, in randomized order. */
export async function withProviderFailover<T>(
  providers: readonly AiProvider[],
  attempt: (provider: AiProvider) => Promise<T>,
  options: {
    random?: () => number;
    onFailure?: (provider: AiProvider, error: unknown) => void;
  } = {},
) {
  if (providers.length === 0) throw new Error("AI_NOT_CONFIGURED");
  const failures: unknown[] = [];
  for (const provider of providerOrder(providers, options.random)) {
    try {
      return { result: await attempt(provider), provider };
    } catch (error) {
      failures.push(error);
      options.onFailure?.(provider, error);
    }
  }
  throw new AggregateError(failures, "ALL_AI_PROVIDERS_FAILED");
}
