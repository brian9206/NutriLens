"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BrandLogo } from "@/components/ui/logo";
import { Progress } from "@/components/ui/misc";
import { calculateCalorieTarget, calculateHydrationTarget, calculateMacroTargets, type Activity } from "@/lib/nutrition/calculations";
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
  "onboarding.stepBodyFat",
  "onboarding.stepReview",
];
const DEFAULT_AGE = 25;
const DEFAULT_WEIGHT_KG = 70;
const DEFAULT_HEIGHT_CM = 170;
const DEFAULT_ACTIVITY: Activity = "MODERATE";
const DEFAULT_CALORIES = calculateCalorieTarget(DEFAULT_WEIGHT_KG, DEFAULT_HEIGHT_CM, DEFAULT_AGE, DEFAULT_ACTIVITY);
const DEFAULT_MACROS = calculateMacroTargets(DEFAULT_CALORIES);
const BODY_FAT_MIN = 3;
const BODY_FAT_MAX = 60;

function parseBodyFat(raw: string): number | null {
  const trimmed = raw.trim();
  if (trimmed === "") return null;
  const value = Number(trimmed);
  if (!Number.isFinite(value) || value < BODY_FAT_MIN || value > BODY_FAT_MAX) return null;
  return value;
}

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
  const [age, setAge] = useState(DEFAULT_AGE);
  const [weightKg, setWeightKg] = useState(DEFAULT_WEIGHT_KG);
  const [heightCm, setHeightCm] = useState(DEFAULT_HEIGHT_CM);
  const [bodyFat, setBodyFat] = useState("");
  const [activity, setActivity] = useState<Activity>(DEFAULT_ACTIVITY);
  const [calories, setCalories] = useState(DEFAULT_CALORIES);
  const [protein, setProtein] = useState(String(DEFAULT_MACROS.proteinGrams));
  const [carbs, setCarbs] = useState(String(DEFAULT_MACROS.carbsGrams));
  const [fats, setFats] = useState(String(DEFAULT_MACROS.fatsGrams));
  const [hydration, setHydration] = useState(String(calculateHydrationTarget(DEFAULT_WEIGHT_KG)));
  const [offlineCache, setOfflineCache] = useState(false);
  const timezone = useMemo(() => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC", []);
  const bodyFatInvalid = bodyFat.trim() !== "" && parseBodyFat(bodyFat) === null;

  function suggestMacros(nextCalories: number) {
    const suggested = calculateMacroTargets(nextCalories);
    setProtein(String(suggested.proteinGrams));
    setCarbs(String(suggested.carbsGrams));
    setFats(String(suggested.fatsGrams));
  }
  function updateCalories(nextCalories: number) { setCalories(nextCalories); suggestMacros(nextCalories); }
  function recalc(a = age, w = weightKg, h = heightCm, act = activity, bfRaw = bodyFat) {
    updateCalories(calculateCalorieTarget(w, h, a, act, parseBodyFat(bfRaw)));
    if (w !== weightKg) setHydration(String(calculateHydrationTarget(w)));
  }
  function skip() {
    if (step === 0) setName(initialName || t("onboarding.defaultName"));
    if (step === 1) setGoal("GENERAL_HEALTH");
    if (step === 2) { setDiet("OMNIVORE"); setAllergyIds([]); }
    if (step === 3) {
      setAge(DEFAULT_AGE); setWeightKg(DEFAULT_WEIGHT_KG); setHeightCm(DEFAULT_HEIGHT_CM);
      updateCalories(calculateCalorieTarget(DEFAULT_WEIGHT_KG, DEFAULT_HEIGHT_CM, DEFAULT_AGE, DEFAULT_ACTIVITY, parseBodyFat(bodyFat)));
      setHydration(String(calculateHydrationTarget(DEFAULT_WEIGHT_KG)));
    }
    if (step === 4) { setActivity(DEFAULT_ACTIVITY); recalc(age, weightKg, heightCm, DEFAULT_ACTIVITY); }
    if (step === 5) { setBodyFat(""); recalc(age, weightKg, heightCm, activity, ""); }
    setStep((s) => Math.min(6, s + 1));
  }
  async function complete() {
    setError(""); setSaving(true);
    try {
      const response = await fetch("/api/onboarding/complete", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, goal, diet, age, weightKg, heightCm, bodyFatPct: parseBodyFat(bodyFat), activityLevel: activity, timezone, calories, proteinGrams: protein, carbsGrams: carbs, fatsGrams: fats, hydrationMl: hydration, allergyIds, aiConsent: true, offlineCache }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error?.message ?? t("onboarding.couldNotSave"));
      router.replace("/home"); router.refresh();
    } catch (e) { setError(e instanceof Error ? e.message : t("onboarding.couldNotSave")); }
    finally { setSaving(false); }
  }

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-5 py-5 sm:max-w-2xl sm:px-8 lg:max-w-3xl lg:px-10 lg:py-8">
      <div className="mb-5 flex items-center justify-between">
        <Button variant="ghost" size="icon" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0} aria-label={t("onboarding.back")}><ArrowLeft /></Button>
        <BrandLogo markClassName="size-7 rounded-[0.5rem]" wordmarkClassName="text-lg" />
        <span className="w-11 text-right text-xs text-zinc-500">{step + 1}/{STEP_KEYS.length}</span>
      </div>
      <div className="mb-6">
        <div className="mb-2 flex justify-between text-[13px] font-bold uppercase tracking-widest text-zinc-400"><span>{t(STEP_KEYS[step])}</span><span>{Math.round(((step + 1) / STEP_KEYS.length) * 100)}%</span></div>
        <Progress value={((step + 1) / STEP_KEYS.length) * 100} />
      </div>
      <div className="flex-1">
        {step < 6 ? (
          <OnboardingSteps
            step={step} name={name} setName={setName} goal={goal} setGoal={setGoal} diet={diet} setDiet={setDiet}
            allergyIds={allergyIds} setAllergyIds={setAllergyIds} allergies={allergies}
            age={age} weightKg={weightKg} heightCm={heightCm} activity={activity}
            setAge={(v) => { setAge(v); recalc(v); }} setWeight={(v) => { setWeightKg(v); recalc(age, v); }}
            setHeight={(v) => { setHeightCm(v); recalc(age, weightKg, v); }}
            selectActivity={(v) => { setActivity(v); recalc(age, weightKg, heightCm, v); }}
            bodyFat={bodyFat} setBodyFat={(v) => { setBodyFat(v); recalc(age, weightKg, heightCm, activity, v); }}
            bodyFatError={bodyFatInvalid ? t("onboarding.bodyFatRangeError") : undefined}
          />
        ) : (
          <OnboardingReview {...{ calories, setCalories: updateCalories, protein, setProtein, carbs, setCarbs, fats, setFats, hydration, setHydration, offlineCache, setOfflineCache, alreadyComplete, error }} />
        )}
      </div>
      <div className="sticky bottom-0 mt-6 flex gap-3 bg-zinc-950 py-3">
        {step < 6 && <Button variant="outline" className="flex-1" onClick={skip}>{t("onboarding.skip")}</Button>}
        {step < 6 ? <Button className="flex-[2]" onClick={() => setStep((s) => Math.min(6, s + 1))} disabled={step === 5 && bodyFatInvalid}>{t("onboarding.continue")} <ArrowRight className="size-4" /></Button> : <Button className="w-full" onClick={complete} disabled={saving || !protein || !carbs || !fats || !hydration}>{saving ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}{saving ? t("onboarding.saving") : t("onboarding.saveAndContinue")}</Button>}
      </div>
    </div>
  );
}
