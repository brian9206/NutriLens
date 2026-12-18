"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/misc";
import type { Activity } from "@/lib/nutrition/calculations";
import { cn } from "@/lib/utils";
import { useT } from "@/lib/i18n/provider";
import type { TranslationKey } from "@/lib/i18n/t";
import { Choice, ChoiceStep, NumberField } from "./onboarding-fields";

type Props = {
  step: number; name: string; setName: (v: string) => void; goal: string; setGoal: (v: string) => void;
  diet: string; setDiet: (v: string) => void; allergyIds: string[]; setAllergyIds: React.Dispatch<React.SetStateAction<string[]>>;
  allergies: { id: string; name: string }[]; age: number; weightKg: number; heightCm: number; activity: Activity;
  setAge: (n: number) => void; setWeight: (n: number) => void; setHeight: (n: number) => void; selectActivity: (v: Activity) => void;
  bodyFat: string; setBodyFat: (v: string) => void; bodyFatError?: string;
};

// Option lists carry translation keys instead of copy so the same component renders in
// either language without duplicating the enum values.
const GOALS: ReadonlyArray<{ value: string; title: TranslationKey; copy: TranslationKey }> = [
  { value: "WEIGHT_LOSS", title: "onboarding.goalWeightLoss", copy: "onboarding.goalWeightLossCopy" },
  { value: "MUSCLE_GAIN", title: "onboarding.goalMuscleGain", copy: "onboarding.goalMuscleGainCopy" },
  { value: "GENERAL_HEALTH", title: "onboarding.goalGeneralHealth", copy: "onboarding.goalGeneralHealthCopy" },
  { value: "ATHLETIC", title: "onboarding.goalAthletic", copy: "onboarding.goalAthleticCopy" },
];

const DIETS: ReadonlyArray<{ value: string; title: TranslationKey }> = [
  { value: "OMNIVORE", title: "onboarding.dietOmnivore" },
  { value: "VEGETARIAN", title: "onboarding.dietVegetarian" },
  { value: "VEGAN", title: "onboarding.dietVegan" },
  { value: "GLUTEN_FREE", title: "onboarding.dietGlutenFree" },
  { value: "KETO", title: "onboarding.dietKeto" },
  { value: "PLANT_BASED", title: "onboarding.dietPlantBased" },
];

const ACTIVITIES: ReadonlyArray<{ value: Activity; title: TranslationKey; copy: TranslationKey; suffix: string }> = [
  { value: "SEDENTARY", title: "onboarding.activitySedentary", copy: "onboarding.activitySedentaryCopy", suffix: "×1.2" },
  { value: "LIGHT", title: "onboarding.activityLight", copy: "onboarding.activityLightCopy", suffix: "×1.375" },
  { value: "MODERATE", title: "onboarding.activityModerate", copy: "onboarding.activityModerateCopy", suffix: "×1.55" },
  { value: "ACTIVE", title: "onboarding.activityActive", copy: "onboarding.activityActiveCopy", suffix: "×1.725" },
  { value: "VERY_ACTIVE", title: "onboarding.activityVeryActive", copy: "onboarding.activityVeryActiveCopy", suffix: "×1.9" },
];

export function OnboardingSteps(p: Props) {
  const t = useT();
  if (p.step === 0) return <div className="animate-fade-up"><h1 className="font-display text-4xl font-extrabold leading-tight tracking-tight md:text-5xl">{t("onboarding.welcomeTitle")}<br /><span className="text-amber-400">{t("onboarding.welcomeAccent")}</span></h1><p className="mt-4 text-sm leading-6 text-zinc-400">{t("onboarding.welcomeCopy")}</p><div className="mt-10"><Label htmlFor="name">{t("onboarding.nameLabel")}</Label><Input id="name" value={p.name} onChange={(e) => p.setName(e.target.value)} placeholder={t("onboarding.namePlaceholder")} autoComplete="given-name" /></div></div>;
  if (p.step === 1) return <ChoiceStep title={t("onboarding.focusTitle")} copy={t("onboarding.focusCopy")}>{GOALS.map(({ value, title, copy }) => <Choice key={value} active={p.goal === value} onClick={() => p.setGoal(value)} title={t(title)} copy={t(copy)} />)}</ChoiceStep>;
  if (p.step === 2) return <div className="animate-fade-up"><ChoiceStep title={t("onboarding.dietTitle")} copy={t("onboarding.dietCopy")}>{DIETS.map(({ value, title }) => <Choice key={value} active={p.diet === value} onClick={() => p.setDiet(value)} title={t(title)} />)}</ChoiceStep><h2 className="mb-2 mt-7 text-sm font-bold text-zinc-100">{t("onboarding.allergensTitle")} <span className="font-normal text-zinc-500">{t("onboarding.allergensOptional")}</span></h2><p className="mb-3 text-xs leading-5 text-zinc-500">{t("onboarding.allergensCopy")}</p><div className="flex flex-wrap gap-2">{p.allergies.map((allergy) => <button key={allergy.id} type="button" onClick={() => p.setAllergyIds((ids) => ids.includes(allergy.id) ? ids.filter((id) => id !== allergy.id) : [...ids, allergy.id])} className={cn("min-h-11 rounded-full border px-3 text-xs font-semibold", p.allergyIds.includes(allergy.id) ? "border-amber-500/40 bg-amber-500/10 text-amber-300" : "border-zinc-800 text-zinc-400")}>{allergy.name}</button>)}</div></div>;
  if (p.step === 3) return <ChoiceStep title={t("onboarding.bodyTitle")} copy={t("onboarding.bodyCopy")}><NumberField label={t("onboarding.age")} value={p.age} unit={t("onboarding.unitYears")} min={15} max={80} step={1} onChange={p.setAge} /><NumberField label={t("onboarding.weight")} value={p.weightKg} unit={t("onboarding.unitKg")} min={35} max={200} step={0.1} onChange={p.setWeight} /><NumberField label={t("onboarding.height")} value={p.heightCm} unit={t("onboarding.unitCm")} min={140} max={220} step={0.1} onChange={p.setHeight} /></ChoiceStep>;
  if (p.step === 4) return <ChoiceStep title={t("onboarding.activityTitle")} copy={t("onboarding.activityCopy")}>{ACTIVITIES.map(({ value, title, copy, suffix }) => <Choice key={value} active={p.activity === value} onClick={() => p.selectActivity(value)} title={t(title)} copy={t(copy)} suffix={suffix} />)}</ChoiceStep>;
  return <ChoiceStep title={t("onboarding.bodyFatTitle")} copy={t("onboarding.bodyFatCopy")}><div className="md:col-span-2"><Label>{t("onboarding.bodyFatLabel")}</Label><div className="flex items-center gap-2"><Input aria-label={t("onboarding.bodyFatLabel")} type="number" inputMode="decimal" min={3} max={60} step={0.1} value={p.bodyFat} onChange={(e) => p.setBodyFat(e.target.value)} placeholder={t("onboarding.bodyFatPlaceholder")} /><span className="text-sm font-bold text-amber-400">{t("onboarding.unitPercent")}</span></div>{p.bodyFatError && <p role="alert" className="mt-2 text-xs text-red-300">{p.bodyFatError}</p>}</div></ChoiceStep>;
}
