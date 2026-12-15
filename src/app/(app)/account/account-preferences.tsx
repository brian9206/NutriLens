"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Database, Droplets } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/misc";
import { useT } from "@/lib/i18n/provider";

export function AccountPreferences({
  waterTracking,
  offlineCache,
}: {
  waterTracking: boolean;
  offlineCache: boolean;
}) {
  const router = useRouter();
  const t = useT();
  const [water, setWater] = useState(waterTracking);
  const [cache, setCache] = useState(offlineCache);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function savePreferences(
    next: { water: boolean; cache: boolean },
    previous: { water: boolean; cache: boolean },
  ) {
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/preferences", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ waterTracking: next.water, offlineCache: next.cache }),
      });
      if (!response.ok) throw new Error("preferences failed");
      router.refresh();
    } catch {
      setWater(previous.water);
      setCache(previous.cache);
      setMessage(t("accountActions.couldNotSave"));
    } finally {
      setBusy(false);
    }
  }

  async function clearCache() {
    indexedDB.deleteDatabase("nutrilens");
    localStorage.removeItem("nutrilens:last-dashboard");
    if ("caches" in window) {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key.startsWith("nutrilens-private"))
          .map((key) => caches.delete(key)),
      );
    }
    setMessage(t("accountActions.cacheCleared"));
  }

  return (
    <>
      <label className="flex min-h-14 cursor-pointer items-center justify-between gap-4 px-4 py-4">
        <span>
          <span className="flex items-center gap-2 text-sm font-semibold text-ink">
            <Droplets className="size-4 text-recovery" aria-hidden />
            {t("accountActions.waterTracking")}
          </span>
          <span className="mt-1 block text-sm leading-5 text-subtle">
            {t("accountActions.waterTrackingCopy")}
          </span>
        </span>
        <Switch
          checked={water}
          disabled={busy}
          onChange={(event) => {
            const nextWater = event.target.checked;
            const previous = { water, cache };
            setWater(nextWater);
            savePreferences({ water: nextWater, cache }, previous);
          }}
        />
      </label>
      <div className="px-4 py-4">
        <label className="flex min-h-14 cursor-pointer items-center justify-between gap-4">
          <span>
            <span className="flex items-center gap-2 text-sm font-semibold text-ink">
              <Database className="size-4 text-recovery" aria-hidden />
              {t("accountActions.localData")}
            </span>
            <span className="mt-1 block text-sm leading-5 text-subtle">
              {t("accountActions.cacheLabel")}
            </span>
          </span>
          <Switch
            checked={cache}
            disabled={busy}
            onChange={(event) => {
              const nextCache = event.target.checked;
              const previous = { water, cache };
              setCache(nextCache);
              savePreferences({ water, cache: nextCache }, previous);
            }}
          />
        </label>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <Button size="sm" variant="outline" onClick={clearCache}>
            {t("accountActions.clearCache")}
          </Button>
          <p aria-live="polite" className="text-sm text-subtle">
            {busy ? t("accountActions.saving") : message}
          </p>
        </div>
      </div>
    </>
  );
}
