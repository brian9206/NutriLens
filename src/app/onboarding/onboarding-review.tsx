"use client";

import { Card } from "@/components/ui/card";
import { useT } from "@/lib/i18n/provider";
import { NumberField, SmallNumber } from "./onboarding-fields";

type Props = {
  calories: number; setCalories: (n: number) => void; protein: string; setProtein: (v: string) => void;
  carbs: string; setCarbs: (v: string) => void; fats: string; setFats: (v: string) => void;
  hydration: string; setHydration: (v: string) => void; offlineCache: boolean; setOfflineCache: (v: boolean) => void;
  alreadyComplete: boolean; error: string;
};

export function OnboardingReview(p: Props) {
  const t = useT();
  return <div className="animate-fade-up">
    <h1 className="font-display text-3xl font-extrabold tracking-tight">{t("onboarding.reviewTitle")}</h1>
    <p className="mt-2 text-sm leading-6 text-zinc-400">{t("onboarding.reviewCopy")}</p>
    <Card className="mt-5 space-y-4">
      <NumberField label={t("onboarding.dailyCalories")} value={p.calories} unit={t("common.kcal")} min={1} max={20000} onChange={p.setCalories} />
      <div className="grid grid-cols-3 gap-2">
        <SmallNumber label={t("diary.proteinG")} value={p.protein} setValue={p.setProtein} />
        <SmallNumber label={t("diary.carbsG")} value={p.carbs} setValue={p.setCarbs} />
        <SmallNumber label={t("diary.fatsG")} value={p.fats} setValue={p.setFats} />
      </div>
      <NumberField label={t("onboarding.dailyWater")} value={Number(p.hydration || 0)} unit={t("common.ml")} min={1} max={20000} onChange={(v) => p.setHydration(String(v))} />
    </Card>
    <label className="mt-4 flex min-h-11 items-start gap-3 rounded-xl bg-zinc-900 p-3 text-xs leading-5 text-zinc-400"><input type="checkbox" checked={p.offlineCache} onChange={(e) => p.setOfflineCache(e.target.checked)} className="mt-0.5 size-4 accent-amber-500" />{t("onboarding.cacheLabel")}</label>
    <p className="mt-3 text-[11px] leading-5 text-zinc-500">{t("onboarding.consent")}</p>
    {p.alreadyComplete && <p className="mt-3 text-xs text-amber-300">{t("onboarding.replayWarning")}</p>}
    {p.error && <p role="alert" className="mt-3 rounded-xl bg-red-500/10 p-3 text-sm text-red-300">{p.error}</p>}
  </div>;
}
