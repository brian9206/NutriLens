import { z } from "zod";
import { parseAiProviders } from "@/lib/ai/providers";

// Only the literal value `false` (trimmed, any case) closes public registration.
// An absent or blank variable keeps the previous open-registration behaviour.
function parseBoolean(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined || value.trim() === "") return fallback;
  return value.trim().toLowerCase() !== "false";
}

const schema = z.object({
  DATABASE_URL: z.string().min(1),
  AUTH_SECRET: z.string().min(16),
  AUTH_GOOGLE_ID: z.string().optional(),
  AUTH_GOOGLE_SECRET: z.string().optional(),
  AUTH_URL: z.string().url().default("http://localhost:3000"),
  // When false, the signIn callback sends brand-new Google users to /invitation and
  // requires INVITATION_CODE before the adapter may insert a user row.
  ALLOW_PUBLIC_REGISTRATION: z.boolean(),
  INVITATION_CODE: z.string().optional(),
  OPEN_FOOD_FACTS_USER_AGENT: z.string().default("NutriLens/1.0 (local)"),
});

// Production must supply its own signing secret: the fallback is public, and a server running
// with it lets anyone forge invitation grants and Auth.js OAuth state/PKCE cookies. `next build`
// imports this module to collect route data and sets NEXT_PHASE; it never serves traffic.
const authSecret =
  process.env.AUTH_SECRET ??
  (process.env.NODE_ENV === "production" && process.env.NEXT_PHASE !== "phase-production-build"
    ? undefined
    : "development-only-secret-change-me");

export const env = schema.parse({
  DATABASE_URL: process.env.DATABASE_URL,
  AUTH_SECRET: authSecret,
  AUTH_GOOGLE_ID: process.env.AUTH_GOOGLE_ID,
  AUTH_GOOGLE_SECRET: process.env.AUTH_GOOGLE_SECRET,
  AUTH_URL: process.env.AUTH_URL,
  ALLOW_PUBLIC_REGISTRATION: parseBoolean(process.env.ALLOW_PUBLIC_REGISTRATION, true),
  INVITATION_CODE: process.env.INVITATION_CODE,
  OPEN_FOOD_FACTS_USER_AGENT: process.env.OPEN_FOOD_FACTS_USER_AGENT,
});
export const aiProviders = parseAiProviders(process.env);
