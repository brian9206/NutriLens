"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, Pencil, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/misc";
import { useT } from "@/lib/i18n/provider";
import { mealLabel } from "@/lib/i18n/labels";
import { applyEntryEdit, MEAL_VALUES, NUTRIENT_FIELDS, type EntrySnapshot, type Meal, type NutrientField } from "@/lib/diary/edit";
import type { DiaryEntryDto } from "@/lib/diary/types";

type FormState = {
  foodName: string;
  servingDescription: string;
  meal: string;
  consumedAt: string;
  amount: string;
  nutrients: Record<NutrientField, string>;
};

function toLocalInput(iso: string) {
  const date = new Date(iso);
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 16);
}
const round = (value: number) => Math.round(value * 100) / 100;
const numOrNull = (value: string) => value.trim() === "" ? null : Number(value);
const browserTimezone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";

/** The positive amount the entry was saved with; a zero amount cannot anchor a scaling ratio. */
function savedAmount(entry: DiaryEntryDto) {
  for (const value of [entry.consumedGrams, entry.servingQuantity]) {
    if (value !== null && value > 0) return value;
  }
  return 1;
}

/**
 * Nutrition is edited here, in the diary, instead of on a separate review step. The entry is the
 * record that counts toward the day, so this form is the only place food numbers change.
 */
export function NutritionEditForm({ entry }: { entry: DiaryEntryDto }) {
  const router = useRouter();
  const t = useT();
  // Gram-based entries (per-100 g panels) are adjusted by weight; everything else by servings.
  const gramBased = entry.consumedGrams !== null;
  const initialAmount = savedAmount(entry);
  // The ratio scales from the last amount that was a real number, never from the empty field a
  // mid-edit input holds, so clearing it and retyping still rescales the nutrients exactly once.
  const lastAmount = useRef(initialAmount);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState<FormState>(() => ({
    foodName: entry.foodName,
    servingDescription: entry.servingDescription,
    meal: entry.meal,
    consumedAt: toLocalInput(entry.consumedAt),
    amount: String(initialAmount),
    nutrients: Object.fromEntries(NUTRIENT_FIELDS.map((field) => [field, entry[field] === null ? "" : String(entry[field])])) as Record<NutrientField, string>,
  }));

  function snapshotOf(state: FormState, amount: number): EntrySnapshot {
    const nutrients = Object.fromEntries(NUTRIENT_FIELDS.map((field) => [field, numOrNull(state.nutrients[field])]));
    return {
      foodName: state.foodName, servingDescription: state.servingDescription, meal: state.meal as Meal,
      consumedAt: new Date(state.consumedAt), localDate: new Date(state.consumedAt), timezone: browserTimezone(),
      servingQuantity: gramBased ? null : amount,
      consumedGrams: gramBased ? amount : null,
      ...nutrients,
    } as EntrySnapshot;
  }

  // Changing the amount rescales the visible numbers with the same rule the API persists, so the
  // form always shows exactly what will be saved. The snapshot is built from the last valid amount
  // rather than the raw input, which is briefly empty while it is retyped; a ratio taken from that
  // empty value would leave the nutrient fields unscaled.
  function changeAmount(value: string) {
    const next = { ...form, amount: value };
    const amount = Number(value);
    if (Number.isFinite(amount) && amount > 0) {
      const scaled = applyEntryEdit(snapshotOf(form, lastAmount.current), gramBased ? { consumedGrams: amount } : { servingQuantity: amount });
      lastAmount.current = amount;
      next.nutrients = Object.fromEntries(
        NUTRIENT_FIELDS.map((field) => [field, scaled[field] === null ? "" : String(round(scaled[field] as number))]),
      ) as Record<NutrientField, string>;
    }
    setForm(next);
  }
  const setNutrient = (field: NutrientField) => (event: React.ChangeEvent<HTMLInputElement>) =>
    setForm({ ...form, nutrients: { ...form.nutrients, [field]: event.target.value } });

  async function submit(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setError("");
    try {
      const response = await fetch(`/api/food-log/${entry.id}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          version: entry.version,
          foodName: form.foodName, servingDescription: form.servingDescription, meal: form.meal,
          consumedAt: new Date(form.consumedAt).toISOString(), timezone: browserTimezone(),
          ...(gramBased ? { consumedGrams: Number(form.amount) } : { servingQuantity: Number(form.amount) }),
          ...Object.fromEntries(NUTRIENT_FIELDS.map((field) => [field, numOrNull(form.nutrients[field])])),
        }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error?.message || t("nutrition.couldNotSave"));
      setOpen(false); router.refresh();
    } catch (err) { setError(err instanceof Error ? err.message : t("nutrition.couldNotSave")); }
    finally { setBusy(false); }
  }

  if (!open) return <Button variant="secondary" size="sm" onClick={() => setOpen(true)}><Pencil className="size-4" />{t("nutrition.editButton")}</Button>;
  return <form onSubmit={submit} className="mt-3 w-full rounded-2xl border border-amber-500/20 bg-amber-500/5 p-4">
    <h2 className="font-display text-lg font-bold text-amber-100">{t("nutrition.title")}</h2>
    <p className="mb-3 text-xs leading-5 text-amber-300/80">{t("nutrition.copy")}</p>
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      <div className="col-span-2 sm:col-span-3"><Label>{t("nutrition.foodName")}</Label><Input value={form.foodName} onChange={(e) => setForm({ ...form, foodName: e.target.value })} required maxLength={160} /></div>
      <div className="col-span-2 sm:col-span-3"><Label>{t("nutrition.servingDescription")}</Label><Input value={form.servingDescription} onChange={(e) => setForm({ ...form, servingDescription: e.target.value })} required maxLength={120} /></div>
      <div><Label>{t("nutrition.meal")}</Label><select value={form.meal} onChange={(e) => setForm({ ...form, meal: e.target.value })} className="h-11 w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 text-sm">{MEAL_VALUES.map((meal) => <option key={meal} value={meal}>{mealLabel(meal, t)}</option>)}</select></div>
      <div><Label>{t("nutrition.consumedAt")}</Label><Input type="datetime-local" value={form.consumedAt} onChange={(e) => setForm({ ...form, consumedAt: e.target.value })} required /></div>
      <div className="col-span-2 sm:col-span-3"><Label>{gramBased ? t("nutrition.grams") : t("nutrition.servings")}</Label><Input type="number" min="0.01" step={gramBased ? "any" : "0.01"} value={form.amount} onChange={(e) => changeAmount(e.target.value)} required /><p className="mt-1 text-[11px] text-zinc-500">{t("nutrition.amountHint")}</p></div>
      <NutrientInput label={t("nutrition.calories")} value={form.nutrients.calories} onChange={setNutrient("calories")} step="1" />
      <NutrientInput label={t("nutrition.protein")} value={form.nutrients.proteinGrams} onChange={setNutrient("proteinGrams")} step="0.1" />
      <NutrientInput label={t("nutrition.carbs")} value={form.nutrients.carbsGrams} onChange={setNutrient("carbsGrams")} step="0.1" />
      <NutrientInput label={t("nutrition.fats")} value={form.nutrients.fatsGrams} onChange={setNutrient("fatsGrams")} step="0.1" />
      <NutrientInput label={t("nutrition.fiber")} value={form.nutrients.fiberGrams} onChange={setNutrient("fiberGrams")} step="0.1" />
      <NutrientInput label={t("nutrition.sugar")} value={form.nutrients.sugarGrams} onChange={setNutrient("sugarGrams")} step="0.1" />
      <NutrientInput label={t("nutrition.sodium")} value={form.nutrients.sodiumMg} onChange={setNutrient("sodiumMg")} step="1" />
    </div>
    {error && <p role="alert" className="mt-3 text-xs text-red-300">{error}</p>}
    <div className="mt-4 flex gap-2"><Button type="button" variant="ghost" onClick={() => setOpen(false)}><X className="size-4" />{t("common.cancel")}</Button><Button type="submit" className="flex-1" disabled={busy}>{busy ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}{t("common.save")}</Button></div>
  </form>;
}

function NutrientInput({ label, value, onChange, step }: { label: string; value: string; onChange: (event: React.ChangeEvent<HTMLInputElement>) => void; step: string }) {
  const t = useT();
  return <div><Label>{label}</Label><Input type="number" min="0" step={step} value={value} onChange={onChange} placeholder={t("nutrition.unavailable")} /></div>;
}

