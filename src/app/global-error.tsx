"use client";

import { useEffect } from "react";

/**
 * Replaces the root layout when a render error escapes it, so it cannot use
 * LocaleProvider or read request headers. Copy stays English (this is an emergency
 * surface), but `<html lang>` is corrected on mount so assistive tech announces the
 * right language. The DOM attribute is updated directly rather than via state: this is
 * the "sync an external system" effect pattern and avoids a cascading re-render on an
 * already-failing page.
 */
export default function GlobalError({ error, reset }: { error: Error; reset: () => void }) {
  useEffect(() => {
    const preferred = navigator.languages?.[0] ?? navigator.language;
    if (!preferred) return;
    const lower = preferred.toLowerCase();
    document.documentElement.lang = lower.startsWith("zh") && !lower.includes("cn") ? "zh-TW" : "en";
  }, []);
  void error;
  return (
    <html lang="en" className="dark">
      <body className="bg-zinc-950 text-zinc-50">
        <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center px-6 text-center">
          <h1 className="font-display text-2xl font-bold">Something went wrong</h1>
          <p className="mt-2 text-sm text-zinc-400">Your saved records were not changed.</p>
          <button onClick={reset} className="mt-6 min-h-11 rounded-xl bg-amber-500 px-5 text-sm font-bold text-zinc-950">Try again</button>
        </main>
      </body>
    </html>
  );
}
