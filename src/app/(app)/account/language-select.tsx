"use client";

import { useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Globe } from "lucide-react";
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
    <div className="px-4 py-4">
      <div className="flex items-start gap-2">
        <Globe className="mt-0.5 size-4 shrink-0 text-recovery" aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-ink">{t("account.languageTitle")}</p>
          <p className="mt-1 text-sm leading-5 text-subtle">{t("account.languageCopy")}</p>
        </div>
      </div>
      <div className="mt-3 flex gap-2" role="group" aria-label={t("account.languageTitle")}>
        {LOCALES.map((locale) => (
          <button
            key={locale}
            type="button"
            lang={locale}
            disabled={busy}
            aria-pressed={locale === current}
            onClick={() => change(locale)}
            className={`min-h-11 flex-1 rounded-md border px-3 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 disabled:opacity-60 ${
              locale === current
                ? "border-amber-500/50 bg-amber-500/10 text-amber-300"
                : "border-hairline bg-raised text-ink hover:border-accent/40"
            }`}
          >
            {LOCALE_LABELS[locale]}
          </button>
        ))}
      </div>
      <p className="mt-2 text-sm text-subtle" aria-live="polite">
        {busy ? t("account.languageSaving") : message}
      </p>
    </div>
  );
}
