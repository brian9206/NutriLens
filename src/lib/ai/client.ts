import "server-only";
import { GoogleGenAI } from "@google/genai";
import OpenAI from "openai";
import type { AiProvider } from "@/lib/ai/providers";
import { createProxyFetch } from "@/lib/ai/proxy-fetch";

const geminiClients = new WeakMap<AiProvider, GoogleGenAI>();
const openaiClients = new WeakMap<AiProvider, OpenAI>();

/**
 * Clients are shared per configured provider so their HTTP connection pools (and proxy
 * tunnels, when configured) are reused across scans.
 */
export function getGeminiClient(provider: AiProvider) {
  const cached = geminiClients.get(provider);
  if (cached) return cached;
  const client = new GoogleGenAI({
    apiKey: provider.apiKey,
    httpOptions: {
      ...(provider.baseUrl ? { baseUrl: provider.baseUrl } : {}),
      ...(provider.proxyUrl ? { fetch: createProxyFetch(provider.proxyUrl) } : {}),
      // Bound each call so a hung provider cannot consume the whole `after()` budget.
      timeout: provider.timeoutSeconds * 1000,
      // Provider failover owns retries: a failed provider must not delay the next attempt.
      retryOptions: { attempts: 1 },
    },
  });
  geminiClients.set(provider, client);
  return client;
}

export function getOpenAIClient(provider: AiProvider) {
  const cached = openaiClients.get(provider);
  if (cached) return cached;
  const client = new OpenAI({
    apiKey: provider.apiKey,
    baseURL: provider.baseUrl,
    maxRetries: 0,
    // Bound each call so a hung provider cannot consume the whole `after()` budget.
    timeout: provider.timeoutSeconds * 1000,
    ...(provider.proxyUrl ? { fetch: createProxyFetch(provider.proxyUrl) } : {}),
  });
  openaiClients.set(provider, client);
  return client;
}
