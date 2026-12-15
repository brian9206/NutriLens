"use client";
import { useEffect, useState } from "react";
import { useLocale, useT } from "@/lib/i18n/provider";

type Snapshot = { savedAt: string; date: string; calories: number | null; target: number | null; hydrationMl: number; waterTracking?: boolean };

export function OfflineSnapshotWriter({ enabled, data }: { enabled: boolean; data: Snapshot }) {
  useEffect(() => {
    if (enabled) localStorage.setItem("nutrilens:last-dashboard", JSON.stringify({ ...data, savedAt: new Date().toISOString() }));
  }, [enabled, data]);
  return null;
}

export function OfflineSnapshotReader() {
  const t = useT();
  const locale = useLocale();
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  useEffect(() => {
    // Hydrate a local-only read-only snapshot after mount to avoid SSR reads.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    try { const raw = localStorage.getItem("nutrilens:last-dashboard"); if (raw) { const cached = JSON.parse(raw); setSnapshot(cached); } } catch { setSnapshot(null); }
  }, []);
  if (!snapshot) return null;
  // Snapshots written before the water-tracking preference existed have no flag; treat them as on.
  const showWater = snapshot.waterTracking ?? true;
  return <section className="mt-6 w-full rounded-2xl border border-zinc-800 bg-zinc-900 p-4 text-left"><p className="text-[12px] font-bold uppercase tracking-widest text-cyan-400">{t("offline.snapshotLabel")} · {new Date(snapshot.savedAt).toLocaleString(locale)}</p><p className="mt-2 text-sm text-zinc-300">{snapshot.date}: {snapshot.calories ?? "—"} / {snapshot.target ?? "—"} {t("common.kcal")}{showWater ? ` · ${(snapshot.hydrationMl / 1000).toFixed(2)} ${t("common.liters")}` : ""}</p><p className="mt-1 text-[12px] text-zinc-500">{t("offline.snapshotStale")}</p></section>;
}
