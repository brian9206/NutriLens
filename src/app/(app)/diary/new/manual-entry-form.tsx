"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/misc";
import { useT } from "@/lib/i18n/provider";
import { mealLabel } from "@/lib/i18n/labels";

function localNow() { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); }
export function ManualEntryForm({ timezone }: { timezone: string }) {
  const router = useRouter();
  const t = useT();
  const [form, setForm] = useState(() => ({ foodName: "", servingDescription: t("diary.servingCount", { count: 1 }), calories: "", proteinGrams: "", carbsGrams: "", fatsGrams: "", fiberGrams: "", sugarGrams: "", sodiumMg: "", consumedAt: localNow(), meal: "LUNCH" }));
  const [busy, setBusy] = useState(false); const [error, setError] = useState("");
  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm({ ...form, [key]: e.target.value });
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setError("");
    const optional = (v: string) => v === "" ? undefined : Number(v);
    try {
      const response = await fetch("/api/food-log", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ clientMutationId: crypto.randomUUID(), consumedAt: new Date(form.consumedAt).toISOString(), timezone, meal: form.meal, manual: { foodName: form.foodName, servingDescription: form.servingDescription, calories: Number(form.calories), proteinGrams: optional(form.proteinGrams), carbsGrams: optional(form.carbsGrams), fatsGrams: optional(form.fatsGrams), fiberGrams: optional(form.fiberGrams), sugarGrams: optional(form.sugarGrams), sodiumMg: optional(form.sodiumMg) } }) });
      const body = await response.json(); if (!response.ok) throw new Error(body.error?.message || t("diary.couldNotSave"));
      router.push("/diary"); router.refresh();
    } catch (err) { setError(err instanceof Error ? err.message : t("diary.couldNotSave")); } finally { setBusy(false); }
  }
  return <form onSubmit={submit} className="mt-6 grid max-w-4xl gap-4 md:grid-cols-2">
    <div><Label>{t("diary.foodName")}</Label><Input value={form.foodName} onChange={set("foodName")} required maxLength={160} /></div>
    <div><Label>{t("diary.servingDescription")}</Label><Input value={form.servingDescription} onChange={set("servingDescription")} required maxLength={120} /></div>
    <div className="grid grid-cols-2 gap-3 md:col-span-2 md:grid-cols-3"><div><Label>{t("diary.calories")}</Label><Input type="number" min="0" step="1" value={form.calories} onChange={set("calories")} required /></div><div><Label>{t("diary.proteinG")}</Label><Input type="number" min="0" step="0.1" value={form.proteinGrams} onChange={set("proteinGrams")} placeholder={t("diary.unavailablePlaceholder")} /></div><div><Label>{t("diary.carbsG")}</Label><Input type="number" min="0" step="0.1" value={form.carbsGrams} onChange={set("carbsGrams")} placeholder={t("diary.unavailablePlaceholder")} /></div><div><Label>{t("diary.fatsG")}</Label><Input type="number" min="0" step="0.1" value={form.fatsGrams} onChange={set("fatsGrams")} placeholder={t("diary.unavailablePlaceholder")} /></div><div><Label>{t("diary.fiberG")}</Label><Input type="number" min="0" step="0.1" value={form.fiberGrams} onChange={set("fiberGrams")} /></div><div><Label>{t("diary.sugarG")}</Label><Input type="number" min="0" step="0.1" value={form.sugarGrams} onChange={set("sugarGrams")} /></div></div>
    <div className="grid grid-cols-2 gap-3 md:col-span-2"><div><Label>{t("diary.meal")}</Label><select value={form.meal} onChange={set("meal")} className="h-10 w-full rounded-md border border-hairline bg-raised px-3 text-sm text-ink">{["BREAKFAST", "LUNCH", "DINNER", "SNACK"].map((m) => <option key={m} value={m}>{mealLabel(m, t)}</option>)}</select></div><div><Label>{t("diary.consumed")}</Label><Input type="datetime-local" value={form.consumedAt} onChange={set("consumedAt")} required /></div></div>
    {error && <p role="alert" className="rounded-md border border-red-500/20 bg-red-500/10 p-3 text-xs text-red-300 md:col-span-2">{error}</p>}
    <Button className="w-full md:col-span-2 md:w-auto md:justify-self-start" size="lg" type="submit" disabled={busy}>{busy && <Loader2 className="size-4 animate-spin" />}{t("diary.saveManual")}</Button>
  </form>;
}
