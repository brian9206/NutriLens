"use client";

import { useEffect } from "react";
import type { Locale } from "@/lib/i18n/config";

/**
 * Reconciles the NEXT_LOCALE cookie with the account's saved locale.
 *
 * The root layout must render `<html lang>` before any page loads, and proxy cannot read
 * the database, so a user who changed language on another device can arrive with a stale
 * cookie. Cookies cannot be written during Server Component render, so this one-shot
 * client call rewrites the cookie (the Route Handler persists it) and reloads.
 */
export function LocaleCookieSync({ current, expected }: { current: Locale; expected: Locale }) {
  useEffect(() => {
    if (current === expected) return;
    let cancelled = false;
    void fetch("/api/account/locale", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ locale: expected }),
    })
      .then((response) => {
        if (response.ok && !cancelled) window.location.reload();
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [current, expected]);
  return null;
}
