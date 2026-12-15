"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CalendarDays,
  ChartColumn,
  ChevronRight,
  Droplet,
  Droplets,
  Loader2,
  Moon,
  NotebookText,
  Plus,
  ScanLine,
  Trash2,
  Utensils,
} from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Progress } from "@/components/ui/misc";
import { useLocale, useT } from "@/lib/i18n/provider";
import { cn, formatDate, formatNumber } from "@/lib/utils";
import type { DiaryEntryDto, DiaryTarget, DiaryTotals, WaterEntryDto } from "@/lib/diary/types";
import { LogEntryDrawer, type LoggedResponse } from "./log-entry-drawer";
import { RhythmCurve } from "./rhythm-curve";
import { RhythmLedger } from "./rhythm-ledger";

function computeTotals(logs: DiaryEntryDto[]): DiaryTotals {
  const sum = (key: keyof DiaryTotals) => {
    const values = logs.map((log) => log[key]);
    if (!values.some((value) => value !== null)) return null;
    return values.reduce<number>((total, value) => total + (value ?? 0), 0);
  };
  return {
    calories: sum("calories"),
    proteinGrams: sum("proteinGrams"),
    carbsGrams: sum("carbsGrams"),
    fatsGrams: sum("fatsGrams"),
    fiberGrams: sum("fiberGrams"),
    sugarGrams: sum("sugarGrams"),
    sodiumMg: sum("sodiumMg"),
  };
}

const byConsumedAt = (a: { consumedAt: string }, b: { consumedAt: string }) =>
  new Date(a.consumedAt).getTime() - new Date(b.consumedAt).getTime();

export function HomeWorkspace({
  userName,
  userImage,
  date,
  timezone,
  showWater,
  initialLogs,
  initialWater,
  target,
  insightNarrative,
  initialHour,
}: {
  userName: string | null;
  userImage: string | null;
  date: string;
  timezone: string;
  showWater: boolean;
  initialLogs: DiaryEntryDto[];
  initialWater: WaterEntryDto[];
  target: DiaryTarget;
  insightNarrative: string;
  initialHour: number;
}) {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const [logs, setLogs] = useState(initialLogs);
  const [water, setWater] = useState(initialWater);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [busyKey, setBusyKey] = useState("");
  const [message, setMessage] = useState("");
  const [routines, setRoutines] = useState({ hydration: false, meals: false, windDown: false });

  const totals = useMemo(() => computeTotals(logs), [logs]);
  const hydrationMl = useMemo(() => water.reduce((total, entry) => total + entry.amountMl, 0), [water]);
  const incomplete = logs.some(
    (entry) =>
      entry.calories === null ||
      entry.proteinGrams === null ||
      entry.carbsGrams === null ||
      entry.fatsGrams === null,
  );
  const percent =
    target && totals.calories !== null ? (totals.calories / target.calories) * 100 : null;
  const remaining =
    target && totals.calories !== null ? target.calories - totals.calories : null;
  const greeting =
    initialHour < 12
      ? t("home.goodMorning")
      : initialHour < 17
        ? t("home.goodAfternoon")
        : t("home.goodEvening");
  const dateLabel = formatDate(date, "UTC", locale);
  const weekday = new Intl.DateTimeFormat(locale, {
    weekday: "short",
    timeZone: "UTC",
  }).format(new Date(`${date}T12:00:00Z`));

  function handleLogged(entry: LoggedResponse) {
    if (entry.dashboard) {
      setLogs([...entry.dashboard.logs].sort(byConsumedAt));
      setWater([...entry.dashboard.water].sort(byConsumedAt));
    } else {
      const newEntry: DiaryEntryDto = entry;
      setLogs((previous) => [...previous, newEntry].sort(byConsumedAt));
    }
    router.refresh();
  }

  async function quickWater(amountMl: number) {
    setBusyKey(`water-${amountMl}`);
    setMessage("");
    try {
      const response = await fetch("/api/hydration", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientMutationId: crypto.randomUUID(),
          amountMl,
          consumedAt: new Date().toISOString(),
          timezone,
        }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error?.message || t("home.failedToAddWater"));
      setWater((previous) => [...previous, body.data as WaterEntryDto].sort(byConsumedAt));
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : t("home.failedToAddWater"));
    } finally {
      setBusyKey("");
    }
  }

  async function removeTodayWater() {
    setBusyKey("water-clear");
    setMessage("");
    try {
      const response = await fetch(`/api/food-log?date=${encodeURIComponent(date)}`);
      const body = await response.json();
      const existing = (body.data?.water ?? []) as WaterEntryDto[];
      await Promise.all(
        existing.map((entry) => fetch(`/api/hydration/${entry.id}`, { method: "DELETE" })),
      );
      setWater([]);
      router.refresh();
    } catch {
      setMessage(t("home.failedToAddWater"));
    } finally {
      setBusyKey("");
    }
  }

  async function deleteLog(entry: DiaryEntryDto) {
    if (!confirm(t("diary.deleteConfirm", { food: entry.foodName }))) return;
    setBusyKey(`delete-food-${entry.id}`);
    setMessage("");
    try {
      const response = await fetch(`/api/food-log/${entry.id}`, { method: "DELETE" });
      if (!response.ok) throw new Error();
      setLogs((previous) => previous.filter((item) => item.id !== entry.id));
      router.refresh();
    } catch {
      setMessage(t("diary.couldNotDelete"));
    } finally {
      setBusyKey("");
    }
  }

  async function deleteWater(entry: WaterEntryDto) {
    setBusyKey(`delete-water-${entry.id}`);
    setMessage("");
    try {
      const response = await fetch(`/api/hydration/${entry.id}`, { method: "DELETE" });
      if (!response.ok) throw new Error();
      setWater((previous) => previous.filter((item) => item.id !== entry.id));
      router.refresh();
    } catch {
      setMessage(t("diary.couldNotDelete"));
    } finally {
      setBusyKey("");
    }
  }

  async function logAgain(entry: DiaryEntryDto) {
    setBusyKey(`again-${entry.id}`);
    setMessage("");
    try {
      const response = await fetch("/api/food-log", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientMutationId: crypto.randomUUID(),
          duplicateOf: entry.id,
          consumedAt: new Date().toISOString(),
          timezone,
          meal: entry.meal,
        }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error?.message || t("diary.couldNotUpdate"));
      const data = body.data as LoggedResponse;
      if (data.dashboard) {
        setLogs([...data.dashboard.logs].sort(byConsumedAt));
        setWater([...data.dashboard.water].sort(byConsumedAt));
      }
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : t("diary.couldNotUpdate"));
    } finally {
      setBusyKey("");
    }
  }

  const macros = [
    {
      label: t("account.protein"),
      value: totals.proteinGrams,
      target: target?.proteinGrams,
      color: "bg-recovery",
    },
    {
      label: t("account.carbs"),
      value: totals.carbsGrams,
      target: target?.carbsGrams,
      color: "bg-accent/70",
    },
    {
      label: t("account.fats"),
      value: totals.fatsGrams,
      target: target?.fatsGrams,
      color: "bg-slate-400",
    },
  ];

  const routineItems = [
    { key: "hydration", label: t("home.routineHydration"), icon: Droplets },
    { key: "meals", label: t("home.routineMeals"), icon: Utensils },
    { key: "windDown", label: t("home.routineWindDown"), icon: Moon },
  ] as const;

  const hydrationTarget = target?.hydrationMl ?? null;
  const hydrationPercent = hydrationTarget ? (hydrationMl / hydrationTarget) * 100 : 0;

  return (
    <div className="min-h-dvh bg-canvas">
      <header className="sticky top-0 z-30 flex h-12 items-center justify-between gap-2 border-b border-hairline bg-canvas/90 px-4 backdrop-blur md:px-6">
        <div className="flex min-w-0 items-center gap-2.5">
          <Link href="/home" className="font-display text-sm font-bold tracking-tight text-ink">
            NUTRILENS
          </Link>
          <span className="hidden items-center rounded-sm border border-accent/30 bg-accent/10 px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.18em] text-accent sm:inline-flex">
            {t("home.brandBadge")}
          </span>
          <span className="hidden items-center gap-1.5 border-l border-hairline pl-2.5 font-mono text-[10px] tabular-nums text-subtle lg:flex">
            <CalendarDays className="size-3" aria-hidden />
            {dateLabel} · {weekday}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <nav className="flex items-center gap-0.5" aria-label={t("nav.primary")}>
            <Link
              href="/diary"
              aria-label={t("home.ledgerView")}
              className="inline-flex h-8 items-center gap-1.5 rounded-md px-2 font-mono text-[10px] uppercase tracking-wider text-subtle transition-colors hover:bg-raised hover:text-ink"
            >
              <NotebookText className="size-3.5" aria-hidden />
              <span className="hidden md:inline">{t("home.ledgerView")}</span>
            </Link>
            <Link
              href="/insights/weekly"
              aria-label={t("home.weekView")}
              className="inline-flex h-8 items-center gap-1.5 rounded-md px-2 font-mono text-[10px] uppercase tracking-wider text-subtle transition-colors hover:bg-raised hover:text-ink"
            >
              <ChartColumn className="size-3.5" aria-hidden />
              <span className="hidden md:inline">{t("home.weekView")}</span>
            </Link>
          </nav>
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-accent bg-accent px-2.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-canvas transition-colors hover:bg-amber-300"
          >
            <Plus className="size-3.5" aria-hidden />
            {t("home.logEntry")}
          </button>
          <Link href="/account" aria-label={t("header.openAccount")} className="hidden sm:block">
            <Avatar name={userName} src={userImage} className="size-8 text-[10px]" />
          </Link>
        </div>
      </header>

      <div className="mx-auto w-full max-w-[1500px]">
        <div className="grid min-h-[calc(100dvh-3rem)] grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[minmax(0,1fr)_380px]">
          <div className="min-w-0 border-b border-hairline lg:border-b-0 lg:border-r">
            <div className="flex flex-wrap items-end justify-between gap-3 border-b border-hairline px-5 py-4 md:px-7">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-accent">
                  {dateLabel} · {weekday}
                </p>
                <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-ink md:text-[28px]">
                  {greeting},{" "}
                  <span className="text-accent">{userName?.split(" ")[0] ?? t("home.greetingFallback")}.</span>
                </h1>
              </div>
              <div className="text-right">
                <p className="font-mono text-[11px] tabular-nums text-subtle">
                  <span className="text-ink">{formatNumber(totals.calories, 0, locale)}</span> /{" "}
                  {target ? formatNumber(target.calories, 0, locale) : "—"} {t("common.kcal")}
                </p>
                <p className="mt-0.5 font-mono text-[10px] uppercase tracking-wider text-faint">
                  {percent === null
                    ? t("home.logFoodToStart")
                    : t("home.percentOfTarget", { percent: Math.round(percent) })}
                </p>
              </div>
            </div>

            <RhythmCurve
              logs={logs}
              water={water}
              showWater={showWater}
              timezone={timezone}
              target={target}
              initialHour={initialHour}
            />

            {message && (
              <p
                role="alert"
                className="border-t border-red-500/20 bg-red-500/10 px-5 py-2 font-mono text-[11px] text-red-300 md:px-7"
              >
                {message}
              </p>
            )}

            <RhythmLedger
              logs={logs}
              water={water}
              showWater={showWater}
              timezone={timezone}
              busyKey={busyKey}
              onDeleteLog={deleteLog}
              onDeleteWater={deleteWater}
              onLogAgain={logAgain}
              onOpenDrawer={() => setDrawerOpen(true)}
            />
          </div>

          <aside className="bg-panel lg:sticky lg:top-12 lg:max-h-[calc(100dvh-3rem)] lg:self-start lg:overflow-y-auto">
            <section className="border-b border-hairline px-5 py-4">
              <div className="flex items-baseline justify-between">
                <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-subtle">
                  {t("home.dailyTargets")}
                </p>
                <span className="font-mono text-[10px] tabular-nums text-faint">{date}</span>
              </div>

              <div className="mt-4">
                <div className="flex items-end justify-between gap-3">
                  <div>
                    <p className="font-mono text-3xl font-semibold leading-none tabular-nums text-ink">
                      {formatNumber(totals.calories, 0, locale)}
                    </p>
                    <p className="mt-1.5 font-mono text-[10px] uppercase tracking-wider text-faint">
                      / {target ? formatNumber(target.calories, 0, locale) : "—"} {t("common.kcal")}
                    </p>
                  </div>
                  <p
                    className={cn(
                      "text-right font-mono text-[10px] uppercase tracking-wider",
                      remaining !== null && remaining < 0 ? "text-red-300" : "text-accent",
                    )}
                  >
                    {remaining === null
                      ? t("home.addTargetInAccount")
                      : remaining >= 0
                        ? t("home.remainingTarget", {
                            amount: `${formatNumber(remaining, 0, locale)} ${t("common.kcal")}`,
                          })
                        : t("home.overTarget", {
                            amount: `${formatNumber(Math.abs(remaining), 0, locale)} ${t("common.kcal")}`,
                          })}
                  </p>
                </div>
                <Progress className="mt-3" value={percent ?? 0} />
                <div className="mt-2 flex justify-between font-mono text-[10px] text-faint">
                  <span>
                    {target && percent !== null
                      ? t("home.percentOfTargetShort", { percent: Math.round(percent) })
                      : t("home.targetNotSet")}
                  </span>
                  {incomplete && <span className="text-amber-400/80">{t("home.partialData")}</span>}
                </div>
              </div>

              <div className="mt-4 space-y-3">
                {macros.map((macro) => {
                  const macroPercent =
                    macro.value !== null && macro.target
                      ? (macro.value / macro.target) * 100
                      : 0;
                  return (
                    <div key={macro.label}>
                      <div className="flex justify-between font-mono text-[10px] tabular-nums">
                        <span className="uppercase tracking-wider text-subtle">{macro.label}</span>
                        <span className="text-ink/80">
                          {formatNumber(macro.value, 1, locale)} /{" "}
                          {formatNumber(macro.target, 0, locale)}
                          {t("common.grams")}
                        </span>
                      </div>
                      <Progress className="mt-1.5 h-1" value={macroPercent} indicatorClassName={macro.color} />
                    </div>
                  );
                })}
                {showWater && (
                  <div>
                    <div className="flex justify-between font-mono text-[10px] tabular-nums">
                      <span className="uppercase tracking-wider text-subtle">{t("home.hydration")}</span>
                      <span className="text-ink/80">
                        {(hydrationMl / 1000).toFixed(2)} /{" "}
                        {hydrationTarget ? (hydrationTarget / 1000).toFixed(2) : "—"} {t("common.liters")}
                      </span>
                    </div>
                    <Progress
                      className="mt-1.5 h-1"
                      value={hydrationPercent}
                      indicatorClassName="bg-recovery"
                    />
                  </div>
                )}
              </div>
            </section>

            <section className="border-b border-hairline px-5 py-4">
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-subtle">
                {t("home.quickLogTitle")}
              </p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <Link
                  href="/scanner"
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-md border border-hairline bg-raised px-2 text-xs font-semibold text-ink transition-colors hover:border-accent/40 hover:text-accent"
                >
                  <ScanLine className="size-3.5" aria-hidden />
                  {t("home.quickScan")}
                </Link>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(true)}
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-md border border-hairline bg-raised px-2 text-xs font-semibold text-ink transition-colors hover:border-accent/40 hover:text-accent"
                >
                  <Plus className="size-3.5" aria-hidden />
                  {t("home.quickManual")}
                </button>
              </div>
              {showWater && (
                <>
                  <div className="mt-2 grid grid-cols-3 gap-2">
                    {[250, 350, 500].map((amount) => (
                      <button
                        key={amount}
                        type="button"
                        onClick={() => quickWater(amount)}
                        disabled={busyKey.startsWith("water-")}
                        className="inline-flex h-9 items-center justify-center gap-1 rounded-md border border-hairline bg-raised px-1.5 font-mono text-[10px] tabular-nums text-ink transition-colors hover:border-recovery/40 hover:text-recovery disabled:opacity-50"
                      >
                        {busyKey === `water-${amount}` ? (
                          <Loader2 className="size-3 animate-spin" aria-hidden />
                        ) : (
                          <Droplet className="size-3 text-recovery" aria-hidden />
                        )}
                        {t("home.quickWater", { amount })}
                      </button>
                    ))}
                  </div>
                  {water.length > 0 && (
                    <button
                      type="button"
                      onClick={removeTodayWater}
                      disabled={busyKey === "water-clear"}
                      className="mt-2 inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-faint transition-colors hover:text-red-300 disabled:opacity-50"
                    >
                      <Trash2 className="size-3" aria-hidden />
                      {t("home.removeTodayWater")}
                    </button>
                  )}
                </>
              )}
            </section>

            <section className="border-b border-hairline px-5 py-4">
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-subtle">
                {t("home.routinesTitle")}
              </p>
              <div className="mt-2 space-y-0.5">
                {routineItems.map((item) => {
                  const Icon = item.icon;
                  const active = routines[item.key];
                  return (
                    <button
                      key={item.key}
                      type="button"
                      role="switch"
                      aria-checked={active}
                      onClick={() =>
                        setRoutines((previous) => ({ ...previous, [item.key]: !previous[item.key] }))
                      }
                      className="flex w-full items-center justify-between rounded-md px-1 py-2 text-left transition-colors hover:bg-raised"
                    >
                      <span className="flex items-center gap-2 text-xs text-ink/90">
                        <Icon className={cn("size-3.5", active ? "text-accent" : "text-subtle")} aria-hidden />
                        {item.label}
                      </span>
                      <span
                        className={cn(
                          "relative h-4 w-7 rounded-full border transition-colors",
                          active ? "border-accent/60 bg-accent/25" : "border-hairline bg-raised",
                        )}
                      >
                        <span
                          className={cn(
                            "absolute top-0.5 size-2.5 rounded-full transition-all",
                            active ? "left-3.5 bg-accent" : "left-0.5 bg-faint",
                          )}
                        />
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            <Link
              href="/insights/weekly"
              className="block border-b border-hairline px-5 py-4 transition-colors hover:bg-raised/60"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-subtle">
                  {t("home.weeklyInsight")}
                </p>
                <ChevronRight className="size-3.5 text-faint" aria-hidden />
              </div>
              <p className="mt-2 font-display text-sm font-semibold text-ink">
                {t("home.weeklyInsightTitle")}
              </p>
              <p className="mt-1.5 text-xs leading-5 text-subtle">{insightNarrative}</p>
            </Link>

            <p className="px-5 py-4 font-mono text-[10px] leading-4 text-faint">
              {t("home.aiDisclaimer")}
            </p>
          </aside>
        </div>
      </div>

      {drawerOpen && (
        <LogEntryDrawer
          timezone={timezone}
          onClose={() => setDrawerOpen(false)}
          onLogged={handleLogged}
        />
      )}
    </div>
  );
}
