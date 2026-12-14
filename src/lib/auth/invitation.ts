import { createHash, createHmac, timingSafeEqual } from "node:crypto";

// Registration-gate helpers. Kept free of `next/headers` and `@/lib/env` so the logic
// stays unit-testable; callers inject the configured code, the signing secret, and time.

export const INVITATION_COOKIE = "nutrilens.invitation";
export const INVITATION_GRANT_TTL_SECONDS = 10 * 60;

export const INVITATION_COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  // Only the Auth.js callback needs the grant; app routes never receive it.
  path: "/api/auth",
  maxAge: INVITATION_GRANT_TTL_SECONDS,
};

/**
 * Constant-time comparison. Hashing both sides first hides length differences from
 * `timingSafeEqual`, which throws when the buffers differ in length. An unconfigured
 * code rejects every input, so a misconfigured deployment fails closed.
 */
export function isInvitationCodeValid(input: string, expected: string | null | undefined): boolean {
  const configured = expected?.trim();
  if (!configured) return false;
  const submitted = createHash("sha256").update(input.trim()).digest();
  const wanted = createHash("sha256").update(configured).digest();
  return timingSafeEqual(submitted, wanted);
}

function signGrant(email: string, expiresAt: number, secret: string): string {
  return createHmac("sha256", secret).update(`${email}\n${expiresAt}`).digest("hex");
}

/** Issues a short-lived, email-bound proof that the invitation code was accepted. */
export function createInvitationGrant(email: string, secret: string, now = Date.now()): string {
  const expiresAt = now + INVITATION_GRANT_TTL_SECONDS * 1000;
  return `${expiresAt}.${signGrant(email.trim().toLowerCase(), expiresAt, secret)}`;
}

export function verifyInvitationGrant(
  email: string,
  value: string | null | undefined,
  secret: string,
  now = Date.now(),
): boolean {
  if (!value) return false;
  const [expiresRaw, signature] = value.split(".");
  const expiresAt = Number(expiresRaw);
  if (!Number.isFinite(expiresAt) || expiresAt <= now || !signature) return false;
  const expected = signGrant(email.trim().toLowerCase(), expiresAt, secret);
  const actual = Buffer.from(signature, "utf8");
  const wanted = Buffer.from(expected, "utf8");
  return actual.length === wanted.length && timingSafeEqual(actual, wanted);
}
