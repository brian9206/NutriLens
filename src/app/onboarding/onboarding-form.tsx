"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/misc";
import { calculateCalorieTarget, type Activity } from "@/lib/nutrition/calculations";
import { useT } from "@/lib/i18n/provider";
import type { TranslationKey } from "@/lib/i18n/t";
import { OnboardingSteps } from "./onboarding-steps";
import { OnboardingReview } from "./onboarding-review";

type Props = { initialName: string; allergies: { id: string; name: string }[]; alreadyComplete: boolean };
const STEP_KEYS: readonly TranslationKey[] = [
  "onboarding.stepWelcome",
  "onboarding.stepGoal",
  "onboarding.stepDiet",
  "onboarding.stepBody",
  "onboarding.stepActivity",
  "onboarding.stepReview",
];

export function OnboardingForm({ initialName, allergies, alreadyComplete }: Props) {
  const router = useRouter();
  const t = useT();
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [name, setName] = useState(initialName);
  const [goal, setGoal] = useState("GENERAL_HEALTH");
  const [diet, setDiet] = useState("OMNIVORE");
  const [allergyIds, setAllergyIds] = useState<string[]>([]);
  const [age, setAge] = useState(25);
  const [weightKg, setWeightKg] = useState(70);
  const [heightCm, setHeightCm] = useState(170);
  const [activity, setActivity] = useState<Activity>("MODERATE");
  const [calories, setCalories] = useState(() => calculateCalorieTarget(70, 170, 25, "MODERATE"));
  const [protein, setProtein] = useState("");
  const [carbs, setCarbs] = useState("");
  const [fats, setFats] = useState("");
  const [hydration, setHydration] = useState("");
  const [offlineCache, setOfflineCache] = useState(false);
  const timezone = useMemo(() => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC", []);

  function recalc(a = age, w = weightKg, h = heightCm, act = activity) { setCalories(calculateCalorieTarget(w, h, a, act)); }
  function skip() {
    if (step === 0) setName(initialName || t("onboarding.defaultName"));
    if (step === 1) setGoal("GENERAL_HEALTH");
    if (step === 2) { setDiet("OMNIVORE"); setAllergyIds([]); }
    if (step === 3) { setAge(25); setWeightKg(70); setHeightCm(170); recalc(25, 70, 170); }
    if (step === 4) { setActivity("MODERATE"); recalc(age, weightKg, heightCm, "MODERATE"); }
    setStep((s) => Math.min(5, s + 1));
  }
  async function complete() {
    setError(""); setSaving(true);
    try {
      const response = await fetch("/api/onboarding/complete", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, goal, diet, age, weightKg, heightCm, activityLevel: activity, timezone, calories, proteinGrams: protein, carbsGrams: carbs, fatsGrams: fats, hydrationMl: hydration, allergyIds, aiConsent: true, offlineCache }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error?.message ?? t("onboarding.couldNotSave"));
      router.replace("/home"); router.refresh();
    } catch (e) { setError(e instanceof Error ? e.message : t("onboarding.couldNotSave")); }
    finally { setSaving(false); }
  }

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-5 py-5">
      <div className="mb-5 flex items-center justify-between">
        <Button variant="ghost" size="icon" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0} aria-label={t("onboarding.back")}><ArrowLeft /></Button>
        <span className="font-display text-xl font-extrabold text-amber-400">NutriLens</span>
        <span className="w-11 text-right text-xs text-zinc-500">{step + 1}/{STEP_KEYS.length}</span>
      </div>
      <div className="mb-6">
        <div className="mb-2 flex justify-between text-[11px] font-bold uppercase tracking-widest text-zinc-400"><span>{t(STEP_KEYS[step])}</span><span>{Math.round(((step + 1) / STEP_KEYS.length) * 100)}%</span></div>
        <Progress value={((step + 1) / STEP_KEYS.length) * 100} />
      </div>
      <div className="flex-1">
        {step < 5 ? (
          <OnboardingSteps
            step={step} name={name} setName={setName} goal={goal} setGoal={setGoal} diet={diet} setDiet={setDiet}
            allergyIds={allergyIds} setAllergyIds={setAllergyIds} allergies={allergies}
            age={age} weightKg={weightKg} heightCm={heightCm} activity={activity}
            setAge={(v) => { setAge(v); recalc(v); }} setWeight={(v) => { setWeightKg(v); recalc(age, v); }}
            setHeight={(v) => { setHeightCm(v); recalc(age, weightKg, v); }}
            selectActivity={(v) => { setActivity(v); recalc(age, weightKg, heightCm, v); }}
          />
        ) : (
          <OnboardingReview {...{ calories, setCalories, protein, setProtein, carbs, setCarbs, fats, setFats, hydration, setHydration, offlineCache, setOfflineCache, alreadyComplete, error }} />
        )}
      </div>
      <div className="sticky bottom-0 mt-6 flex gap-3 bg-zinc-950 py-3">
        {step < 5 && <Button variant="outline" className="flex-1" onClick={skip}>{t("onboarding.skip")}</Button>}
        {step < 5 ? <Button className="flex-[2]" onClick={() => setStep((s) => Math.min(5, s + 1))}>{t("onboarding.continue")} <ArrowRight className="size-4" /></Button> : <Button className="w-full" onClick={complete} disabled={saving || !protein || !carbs || !fats || !hydration}>{saving ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}{saving ? t("onboarding.saving") : t("onboarding.saveAndContinue")}</Button>}
      </div>
    </div>
  );
}
