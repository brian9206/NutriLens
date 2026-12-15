"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, Database, Droplets, Loader2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useT } from "@/lib/i18n/provider";
import { PushToggle } from "./push-toggle";

export function AccountActions({ offlineCache, hydrationReminders, weeklySummary, waterTracking, vapidPublicKey }: { offlineCache: boolean; hydrationReminders: boolean; weeklySummary: boolean; waterTracking: boolean; vapidPublicKey?: string }) {
  const router = useRouter();
  const t = useT();
  const [cache, setCache] = useState(offlineCache);
  const [reminders, setReminders] = useState(hydrationReminders);
  const [weekly, setWeekly] = useState(weeklySummary);
  const [water, setWater] = useState(waterTracking);
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState("");
  const [confirm, setConfirm] = useState("");
  async function savePreferences(next = { cache, reminders, weekly, water }) {
    setBusy("prefs"); setMessage(""); await fetch("/api/preferences", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ waterTracking: next.water, hydrationReminders: next.reminders, reminderTimes: [], weeklySummary: next.weekly, offlineCache: next.cache }) });
    setBusy(""); router.refresh();
  }
  async function clearCache() {
    indexedDB.deleteDatabase("nutrilens");
    localStorage.removeItem("nutrilens:last-dashboard");
    if ("caches" in window) { const keys = await caches.keys(); await Promise.all(keys.filter((k) => k.startsWith("nutrilens-private")).map((k) => caches.delete(k))); }
    setMessage(t("accountActions.cacheCleared"));
  }
  async function removeAccount() {
    if (confirm !== "DELETE") return;
    setBusy("delete");
    const response = await fetch("/api/account", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ confirmation: confirm }) });
    if (response.ok) { indexedDB.deleteDatabase("nutrilens"); location.href = "/"; } else setMessage(t("accountActions.couldNotDelete"));
    setBusy("");
  }
  return <>
    <Card className="mt-0">
      <h2 className="flex items-center gap-2 font-display text-base font-bold"><Droplets className="size-4 text-cyan-400" />{t("accountActions.tracking")}</h2>
      <label className="mt-3 flex min-h-11 items-center justify-between gap-3 text-xs text-zinc-400">{t("accountActions.waterTracking")}<input type="checkbox" checked={water} onChange={(e) => { setWater(e.target.checked); savePreferences({ cache, reminders, weekly, water: e.target.checked }); }} className="size-5 accent-amber-500" /></label>
      <p className="mt-1 text-[12px] leading-4 text-zinc-600">{t("accountActions.waterTrackingCopy")}</p>
    </Card>
    <Card className="mt-0">
      <h2 className="flex items-center gap-2 font-display text-base font-bold"><Database className="size-4 text-cyan-400" />{t("accountActions.localData")}</h2>
      <label className="mt-3 flex min-h-11 items-start gap-3 text-xs leading-5 text-zinc-400"><input type="checkbox" checked={cache} onChange={(e) => { setCache(e.target.checked); savePreferences({ cache: e.target.checked, reminders, weekly, water }); }} className="mt-1 size-4 accent-amber-500" />{t("accountActions.cacheLabel")}</label>
      <Button size="sm" variant="outline" className="mt-2" onClick={clearCache}>{t("accountActions.clearCache")}</Button>
    </Card>
    <Card className="mt-0">
      <h2 className="flex items-center gap-2 font-display text-base font-bold"><Bell className="size-4 text-amber-400" />{t("accountActions.notifications")}</h2>
      {water && <label className="mt-3 flex min-h-11 items-center justify-between gap-3 text-xs text-zinc-400">{t("accountActions.hydrationReminders")}<input type="checkbox" checked={reminders} onChange={(e) => { setReminders(e.target.checked); savePreferences({ cache, reminders: e.target.checked, weekly, water }); }} className="size-5 accent-amber-500" /></label>}
      <label className={`flex min-h-11 items-center justify-between gap-3 text-xs text-zinc-400 ${water ? "" : "mt-3"}`}>{t("accountActions.weeklySummary")}<input type="checkbox" checked={weekly} onChange={(e) => { setWeekly(e.target.checked); savePreferences({ cache, reminders, weekly: e.target.checked, water }); }} className="size-5 accent-amber-500" /></label>
      <p className="mt-1 text-[12px] text-zinc-600">{t("accountActions.notificationsNote")} {busy === "prefs" ? t("accountActions.saving") : ""}</p>
      <PushToggle publicKey={vapidPublicKey} />
    </Card>
    <Card className="mt-0 border-red-500/20 lg:col-span-2">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-red-300"><Trash2 className="size-4" />{t("accountActions.deleteTitle")}</h2>
      <p className="mt-2 text-xs leading-5 text-zinc-400">{t("accountActions.deleteCopy")}</p>
      <Input className="mt-3" value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder={t("accountActions.deletePlaceholder")} aria-label={t("accountActions.deletionConfirmation")} />
      <Button className="mt-2" variant="destructive" disabled={confirm !== "DELETE" || busy === "delete"} onClick={removeAccount}>{busy === "delete" && <Loader2 className="size-4 animate-spin" />}{t("accountActions.deleteButton")}</Button>
      {message && <p className="mt-2 text-xs text-zinc-400">{message}</p>}
    </Card>
  </>;
}
