"use client";

import { useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Globe } from "lucide-react";
import { Card } from "@/components/ui/card";
import { LOCALE_LABELS, LOCALES, localizedHref, type Locale } from "@/lib/i18n/config";
import { useLocale, useT } from "@/lib/i18n/provider";

/**
 * Account-page language switcher.
 *
 * Persists the choice (DB + NEXT_LOCALE cookie) and then refreshes so all server
 * components re-render in the new locale. Because only public pages carry a locale
 * prefix, the current path only needs rewriting when the user happens to be on one.
 */
export function LanguageSelect() {
  const router = useRouter();
  const pathname = usePathname();
  const current = useLocale();
  const t = useT();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [, startTransition] = useTransition();

  async function change(next: Locale) {
    if (next === current) return;
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/account/locale", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ locale: next }),
      });
      if (!response.ok) throw new Error(t("account.languageFailed"));
      setMessage(t("account.languageSaved"));
      const target = localizedHref(pathname, next);
      startTransition(() => {
        if (target !== pathname) router.replace(target);
        router.refresh();
      });
    } catch {
      setMessage(t("account.languageFailed"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="mt-4">
      <h2 className="flex items-center gap-2 font-display text-base font-bold"><Globe className="size-4 text-cyan-400" />{t("account.languageTitle")}</h2>
      <p className="mt-1 text-xs text-zinc-500">{t("account.languageCopy")}</p>
      <div className="mt-3 flex gap-2" role="group" aria-label={t("account.languageTitle")}>
        {LOCALES.map((locale) => (
          <button
            key={locale}
            type="button"
            lang={locale}
            disabled={busy}
            aria-pressed={locale === current}
            onClick={() => change(locale)}
            className={`min-h-11 flex-1 rounded-xl border px-3 text-sm font-semibold transition-colors ${locale === current ? "border-amber-500/50 bg-amber-500/10 text-amber-300" : "border-zinc-800 bg-zinc-900 text-zinc-300 hover:bg-zinc-800/70"} disabled:opacity-60`}
          >
            {LOCALE_LABELS[locale]}
          </button>
        ))}
      </div>
      <p className="mt-2 text-[10px] text-zinc-500" aria-live="polite">{busy ? t("account.languageSaving") : message}</p>
    </Card>
  );
}
