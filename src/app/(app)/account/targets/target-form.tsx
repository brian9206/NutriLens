"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/misc";
import { useT } from "@/lib/i18n/provider";

export function TargetForm({ waterTracking, defaultHydrationMl }: { waterTracking: boolean; defaultHydrationMl: number }) {
  const router = useRouter();
  const t = useT();
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [values, setValues] = useState({ calories: "", proteinGrams: "", carbsGrams: "", fatsGrams: "", hydrationMl: String(defaultHydrationMl) });
  const [busy, setBusy] = useState(false); const [error, setError] = useState("");
  const set = (key: keyof typeof values) => (e: React.ChangeEvent<HTMLInputElement>) => setValues({ ...values, [key]: e.target.value });
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setError("");
    try {
      const response = await fetch("/api/profile/targets", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ effectiveDate: date, ...values }) });
      const body = await response.json(); if (!response.ok) throw new Error(body.error?.message || t("targets.couldNotSave"));
      router.push("/account"); router.refresh();
    } catch (err) { setError(err instanceof Error ? err.message : t("targets.couldNotSave")); } finally { setBusy(false); }
  }
  return <form onSubmit={submit} className="mt-6 grid max-w-4xl gap-4 md:grid-cols-2">
    <div><Label>{t("targets.effectiveDate")}</Label><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} required /></div>
    <div><Label>{t("targets.dailyCaloriesKcal")}</Label><Input type="number" min="1" max="20000" value={values.calories} onChange={set("calories")} required /></div>
    <div className="grid grid-cols-3 gap-2 md:col-span-2"><div><Label>{t("targets.proteinG")}</Label><Input type="number" min="0" value={values.proteinGrams} onChange={set("proteinGrams")} required /></div><div><Label>{t("targets.carbsG")}</Label><Input type="number" min="0" value={values.carbsGrams} onChange={set("carbsGrams")} required /></div><div><Label>{t("targets.fatsG")}</Label><Input type="number" min="0" value={values.fatsGrams} onChange={set("fatsGrams")} required /></div></div>
    {waterTracking && <div><Label>{t("targets.dailyWaterMl")}</Label><Input type="number" min="1" max="20000" value={values.hydrationMl} onChange={set("hydrationMl")} required /></div>}
    {error && <p role="alert" className="rounded-md border border-red-500/20 bg-red-500/10 p-3 text-xs text-red-300 md:col-span-2">{error}</p>}
    <Button className="w-full md:col-span-2 md:w-auto md:justify-self-start" size="lg" type="submit" disabled={busy}>{busy && <Loader2 className="size-4 animate-spin" />}{t("targets.save")}</Button>
  </form>;
}
