"use client";

import { useEffect, useState } from "react";
import { Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/misc";
import { mealLabel } from "@/lib/i18n/labels";
import { useT } from "@/lib/i18n/provider";
import { mealForDate } from "@/lib/utils";
import { MEAL_VALUES } from "@/lib/diary/edit";
import type { DiaryEntryDto, WaterEntryDto } from "@/lib/diary/types";

export type LoggedResponse = DiaryEntryDto & {
  dashboard?: {
    logs: DiaryEntryDto[];
    water: WaterEntryDto[];
  };
};

function localNow() {
  const date = new Date();
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 16);
}

export function LogEntryDrawer({
  timezone,
  onClose,
  onLogged,
}: {
  timezone: string;
  onClose: () => void;
  onLogged: (entry: LoggedResponse) => void;
}) {
  const t = useT();
  const [form, setForm] = useState(() => ({
    foodName: "",
    servingDescription: t("diary.servingCount", { count: 1 }),
    calories: "",
    proteinGrams: "",
    carbsGrams: "",
    fatsGrams: "",
    fiberGrams: "",
    sugarGrams: "",
    sodiumMg: "",
    consumedAt: localNow(),
    meal: mealForDate(new Date(), timezone),
  }));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const set =
    (key: keyof typeof form) =>
    (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      setForm({ ...form, [key]: event.target.value });

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const optional = (value: string) => (value === "" ? undefined : Number(value));
    try {
      const response = await fetch("/api/food-log", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientMutationId: crypto.randomUUID(),
          consumedAt: new Date(form.consumedAt).toISOString(),
          timezone,
          meal: form.meal,
          manual: {
            foodName: form.foodName,
            servingDescription: form.servingDescription,
            calories: Number(form.calories),
            proteinGrams: optional(form.proteinGrams),
            carbsGrams: optional(form.carbsGrams),
            fatsGrams: optional(form.fatsGrams),
            fiberGrams: optional(form.fiberGrams),
            sugarGrams: optional(form.sugarGrams),
            sodiumMg: optional(form.sodiumMg),
          },
        }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error?.message || t("diary.couldNotSave"));
      onLogged(body.data as LoggedResponse);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("diary.couldNotSave"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-labelledby="log-entry-title">
      <button
        type="button"
        aria-label={t("common.close")}
        onClick={onClose}
        className="absolute inset-0 cursor-default bg-black/60 backdrop-blur-[2px]"
      />
      <div className="relative flex h-full w-full max-w-md flex-col border-l border-hairline bg-panel">
        <div className="flex items-start justify-between gap-3 border-b border-hairline px-5 py-4">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-accent">
              {t("home.brandBadge")}
            </p>
            <h2 id="log-entry-title" className="mt-1 font-display text-lg font-bold text-ink">
              {t("home.logEntry")}
            </h2>
            <p className="mt-0.5 text-xs leading-5 text-subtle">{t("diary.manualCopy")}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("common.close")}
            className="grid size-8 shrink-0 place-items-center rounded-md border border-hairline text-subtle hover:text-ink"
          >
            <X className="size-4" aria-hidden />
          </button>
        </div>

        <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
            <div>
              <Label htmlFor="drawer-food-name">{t("diary.foodName")}</Label>
              <Input
                id="drawer-food-name"
                value={form.foodName}
                onChange={set("foodName")}
                required
                maxLength={160}
                autoFocus
              />
            </div>
            <div>
              <Label htmlFor="drawer-serving">{t("diary.servingDescription")}</Label>
              <Input
                id="drawer-serving"
                value={form.servingDescription}
                onChange={set("servingDescription")}
                required
                maxLength={120}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="drawer-calories">{t("diary.calories")}</Label>
                <Input
                  id="drawer-calories"
                  type="number"
                  min="0"
                  step="1"
                  value={form.calories}
                  onChange={set("calories")}
                  required
                />
              </div>
              <div>
                <Label htmlFor="drawer-meal">{t("diary.meal")}</Label>
                <select
                  id="drawer-meal"
                  value={form.meal}
                  onChange={set("meal")}
                  className="h-10 w-full rounded-md border border-hairline bg-raised px-3 text-sm text-ink outline-none focus:border-accent/60 focus:ring-1 focus:ring-accent/30"
                >
                  {MEAL_VALUES.map((meal) => (
                    <option key={meal} value={meal}>
                      {mealLabel(meal, t)}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {(
                [
                  ["proteinGrams", t("diary.proteinG")],
                  ["carbsGrams", t("diary.carbsG")],
                  ["fatsGrams", t("diary.fatsG")],
                  ["fiberGrams", t("diary.fiberG")],
                  ["sugarGrams", t("diary.sugarG")],
                ] as const
              ).map(([key, label]) => (
                <div key={key}>
                  <Label htmlFor={`drawer-${key}`}>{label}</Label>
                  <Input
                    id={`drawer-${key}`}
                    type="number"
                    min="0"
                    step="0.1"
                    value={form[key]}
                    onChange={set(key)}
                    placeholder={t("diary.unavailablePlaceholder")}
                  />
                </div>
              ))}
            </div>
            <div>
              <Label htmlFor="drawer-consumed">{t("diary.consumed")}</Label>
              <Input
                id="drawer-consumed"
                type="datetime-local"
                value={form.consumedAt}
                onChange={set("consumedAt")}
                required
              />
            </div>
            {error && (
              <p role="alert" className="rounded-md border border-red-500/20 bg-red-500/10 p-3 text-xs text-red-300">
                {error}
              </p>
            )}
          </div>
          <div className="flex gap-2 border-t border-hairline px-5 py-4">
            <Button type="submit" disabled={busy} className="flex-1">
              {busy && <Loader2 className="size-4 animate-spin" />}
              {t("diary.saveManual")}
            </Button>
            <Button type="button" variant="outline" onClick={onClose}>
              {t("common.cancel")}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
