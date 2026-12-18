"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/misc";
import { cn } from "@/lib/utils";
import { useT } from "@/lib/i18n/provider";

export function Choice({ active, onClick, title, copy, suffix }: { active: boolean; onClick: () => void; title: string; copy?: string; suffix?: string }) {
  return <button type="button" onClick={onClick} className={cn("flex min-h-14 w-full items-center gap-3 rounded-2xl border p-4 text-left transition-colors", active ? "border-amber-500/50 bg-amber-500/10" : "border-zinc-800 bg-zinc-900 hover:bg-zinc-800/70")}><div className="flex-1"><p className="text-sm font-bold text-zinc-100">{title}</p>{copy && <p className="mt-1 text-xs text-zinc-400">{copy}</p>}</div>{suffix && <span className="rounded-lg bg-zinc-800 px-2 py-1 text-[12px] font-bold text-zinc-400">{suffix}</span>}{active && <Check className="size-5 text-amber-400" />}</button>;
}

export function ChoiceStep({ title, copy, children }: { title: string; copy: string; children: React.ReactNode }) {
  return <div className="animate-fade-up"><h1 className="font-display text-3xl font-extrabold tracking-tight">{title}</h1><p className="mb-5 mt-2 text-sm leading-6 text-zinc-400">{copy}</p><div className="grid gap-2 md:grid-cols-2">{children}</div></div>;
}

export function NumberField({ label, value, unit, min, max, step = "any", onChange }: { label: string; value: number; unit: string; min: number; max: number; step?: number | string; onChange: (n: number) => void }) {
  const [draft, setDraft] = useState(String(value));
  const [syncedValue, setSyncedValue] = useState(value);
  if (syncedValue !== value) {
    setSyncedValue(value);
    const parsed = Number(draft);
    if (draft.trim() === "" || !Number.isFinite(parsed) || parsed !== value) setDraft(String(value));
  }
  function handleChange(next: string) {
    setDraft(next);
    const parsed = Number(next);
    if (next.trim() !== "" && Number.isFinite(parsed) && parsed >= min && parsed <= max) onChange(parsed);
  }
  function handleBlur() {
    const parsed = Number(draft);
    if (draft.trim() === "" || !Number.isFinite(parsed)) {
      setDraft(String(value));
      return;
    }
    const clamped = Math.min(max, Math.max(min, parsed));
    if (clamped !== parsed) {
      setDraft(String(clamped));
      onChange(clamped);
      return;
    }
    setDraft(String(parsed));
  }
  return <div><div className="mb-1.5 flex items-center justify-between"><Label className="mb-0">{label}</Label><span className="text-xs font-bold text-amber-400">{value} {unit}</span></div><Input aria-label={label} type="number" inputMode="decimal" min={min} max={max} step={step} value={draft} onChange={(e) => handleChange(e.target.value)} onBlur={handleBlur} /></div>;
}

export function SmallNumber({ label, value, setValue, min = "0", max, step }: { label: string; value: string; setValue: (v: string) => void; min?: string; max?: string; step?: string }) {
  const t = useT();
  return <div><Label>{label}</Label><Input aria-label={label} type="number" inputMode="decimal" min={min} max={max} step={step} value={value} onChange={(e) => setValue(e.target.value)} placeholder={t("onboarding.required")} /></div>;
}
