import "server-only";
import { GoogleGenAI } from "@google/genai";
import { env } from "@/lib/env";
import { createProxyFetch } from "@/lib/ai/proxy-fetch";

let client: GoogleGenAI | null = null;

/**
 * Shared Gemini client, created once per server process so the underlying HTTP
 * connection pool (and the proxy tunnel, when configured) is reused across scans.
 * Set `GEMINI_PROXY_URL` to route all Gemini traffic through an HTTP proxy.
 */
export function getGeminiClient() {
  if (!env.GEMINI_API_KEY) throw new Error("AI_NOT_CONFIGURED");
  if (!client) {
    client = new GoogleGenAI({
      apiKey: env.GEMINI_API_KEY,
      httpOptions: env.GEMINI_PROXY_URL ? { fetch: createProxyFetch(env.GEMINI_PROXY_URL) } : undefined,
    });
  }
  return client;
}
