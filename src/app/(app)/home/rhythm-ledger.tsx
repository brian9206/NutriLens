"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Droplet,
  ImageIcon,
  Plus,
  ScanLine,
  Utensils,
} from "lucide-react";
import { Badge } from "@/components/ui/misc";
import { ListGradeKcal } from "@/components/ui/nutri-score";
import { mealLabel } from "@/lib/i18n/labels";
import { useLocale, useT } from "@/lib/i18n/provider";
import { cn, formatNumber, localDateFor } from "@/lib/utils";
import { MEAL_VALUES } from "@/lib/diary/edit";
import type { DiaryEntryDto, WaterEntryDto } from "@/lib/diary/types";

type Row =
  | { kind: "food"; id: string; at: string; entry: DiaryEntryDto }
  | { kind: "water"; id: string; at: string; entry: WaterEntryDto };

function formatTime(iso: string, timezone: string, locale: string) {
  return new Intl.DateTimeFormat(locale, {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: timezone,
  }).format(new Date(iso));
}

function daysBetween(localDate: string, today: string) {
  const diff =
    new Date(`${today}T00:00:00.000Z`).getTime() - new Date(`${localDate}T00:00:00.000Z`).getTime();
  return Math.round(diff / 86_400_000);
}

export function RhythmLedger({
  logs,
  water,
  date,
  showWater,
  timezone,
  onOpenDrawer,
}: {
  logs: DiaryEntryDto[];
  water: WaterEntryDto[];
  date: string;
  showWater: boolean;
  timezone: string;
  onOpenDrawer: () => void;
}) {
  const t = useT();
  const locale = useLocale();
  const [filter, setFilter] = useState<string>("ALL");

  const rows = useMemo<Row[]>(() => {
    const merged: Row[] = [
      ...logs.map((entry) => ({
        kind: "food" as const,
        id: `food-${entry.id}`,
        at: entry.consumedAt,
        entry,
      })),
      ...(showWater
        ? water.map((entry) => ({
            kind: "water" as const,
            id: `water-${entry.id}`,
            at: entry.consumedAt,
            entry,
          }))
        : []),
    ];
    merged.sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());
    if (filter === "ALL") return merged;
    if (filter === "WATER") return merged.filter((row) => row.kind === "water");
    return merged.filter((row) => row.kind === "food" && row.entry.meal === filter);
  }, [logs, water, showWater, filter]);

  const dayLabelFor = (localDate: string) => {
    const days = daysBetween(localDate, date);
    if (days === 0) return t("home.dayToday");
    if (days === 1) return t("home.dayYesterday");
    return t("home.daysAgo", { days });
  };

  const filters = [
    { value: "ALL", label: t("home.filterAll") },
    ...MEAL_VALUES.map((meal) => ({ value: meal, label: mealLabel(meal, t) })),
    ...(showWater ? [{ value: "WATER", label: t("home.filterWater") }] : []),
  ];

  return (
    <section className="min-w-0">
      <div className="flex flex-wrap items-end justify-between gap-3 px-5 pb-3 pt-5 md:px-7">
        <div>
          <h2 className="font-display text-base font-bold tracking-tight text-ink">{t("home.ledgerTitle")}</h2>
          <p className="mt-0.5 text-xs text-subtle">{t("home.ledgerCopy")}</p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {filters.map((item) => {
            const active = filter === item.value;
            return (
              <button
                key={item.value}
                type="button"
                aria-pressed={active}
                onClick={() => setFilter(item.value)}
                className={cn(
                  "rounded-sm border px-2 py-1 text-[12px] uppercase tracking-wider transition-colors",
                  active
                    ? "border-accent/50 bg-accent/10 text-accent"
                    : "border-hairline bg-panel text-faint hover:text-subtle",
                )}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="mx-5 mb-5 flex flex-col items-start gap-3 rounded-lg border border-dashed border-hairline bg-panel px-4 py-6 md:mx-7">
          <p className="text-sm text-subtle">{t("home.emptyLedger")}</p>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/scanner"
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-hairline bg-raised px-2.5 text-xs font-semibold text-ink hover:border-accent/40"
            >
              <ScanLine className="size-3.5" aria-hidden />
              {t("home.quickScan")}
            </Link>
            <button
              type="button"
              onClick={onOpenDrawer}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-hairline bg-raised px-2.5 text-xs font-semibold text-ink hover:border-accent/40"
            >
              <Plus className="size-3.5" aria-hidden />
              {t("home.quickManual")}
            </button>
          </div>
        </div>
      ) : (
        <ul className="border-t border-hairline">
          {rows.map((row) => {
            const time = formatTime(row.at, timezone, locale);
            const localDate =
              row.kind === "food" ? row.entry.localDate : localDateFor(new Date(row.at), timezone);
            const dayLabel = dayLabelFor(localDate);
            if (row.kind === "water") {
              const entry = row.entry;
              return (
                <li
                  key={row.id}
                  className="grid grid-cols-[4.5rem_minmax(0,1fr)] gap-3 border-b border-hairline/70 px-5 py-3 last:border-b-0 md:px-7"
                >
                  <span className="pt-1 text-[13px] tabular-nums text-faint">
                    <span className="block leading-tight">{time}</span>
                    <span className="mt-0.5 block text-[11px] leading-tight">{dayLabel}</span>
                  </span>
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="grid size-10 shrink-0 place-items-center rounded-md border border-recovery/25 bg-recovery/10 text-recovery">
                      <Droplet className="size-4" aria-hidden />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-ink">{t("home.filterWater")}</p>
                      <p className="mt-0.5 text-[12px] uppercase tracking-wider text-faint">
                        {formatNumber(entry.amountMl, 0, locale)} {t("common.ml")}
                      </p>
                    </div>
                  </div>
                </li>
              );
            }

            const entry = row.entry;
            const amount =
              entry.servingQuantity !== null
                ? t("diary.servingCount", { count: entry.servingQuantity })
                : entry.consumedGrams !== null
                  ? `${formatNumber(entry.consumedGrams, 0, locale)} ${t("common.grams")}`
                  : entry.servingDescription;
            return (
              <li
                key={row.id}
                className="grid grid-cols-[4.5rem_minmax(0,1fr)] gap-3 border-b border-hairline/70 px-5 py-3 last:border-b-0 md:px-7"
              >
                <span className="pt-1 text-[13px] tabular-nums text-faint">
                  <span className="block leading-tight">{time}</span>
                  <span className="mt-0.5 block text-[11px] leading-tight">{dayLabel}</span>
                </span>
                <div className="flex min-w-0 flex-wrap items-start gap-3">
                  <Link
                    href={`/diary/${entry.id}`}
                    className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-md border border-hairline bg-raised text-faint"
                  >
                    {entry.mediaId ? (
                      <img
                        src={`/api/media/${entry.mediaId}?thumb=1`}
                        alt=""
                        className="size-full object-cover"
                      />
                    ) : (
                      <ImageIcon className="size-4" aria-hidden />
                    )}
                  </Link>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Link
                        href={`/diary/${entry.id}`}
                        className="truncate text-sm font-semibold text-ink hover:text-accent"
                      >
                        {entry.foodName}
                      </Link>
                      <Badge>{mealLabel(entry.meal, t)}</Badge>
                      {entry.edited && (
                        <Badge className="border-accent/30 bg-accent/10 text-accent">{t("diary.edited")}</Badge>
                      )}
                      {entry.bookmarked && <Badge>{t("actions.saved")}</Badge>}
                    </div>
                    <p className="mt-1 truncate text-[12px] tabular-nums text-faint">
                      {amount} · P {formatNumber(entry.proteinGrams, 1, locale)}
                      {t("common.grams")} · C {formatNumber(entry.carbsGrams, 1, locale)}
                      {t("common.grams")} · F {formatNumber(entry.fatsGrams, 1, locale)}
                      {t("common.grams")}
                    </p>
                  </div>
                  <div className="ml-auto flex shrink-0 items-center gap-1">
                    <div className="pr-2">
                      <ListGradeKcal rating={entry.rating} calories={entry.calories} locale={locale} unit={t("common.kcal")} />
                    </div>
                    <Link
                      href={`/diary/${entry.id}`}
                      aria-label={t("home.openEntry")}
                      className="grid size-8 place-items-center rounded-md text-faint transition-colors hover:bg-raised hover:text-ink"
                    >
                      <Utensils className="size-3.5" aria-hidden />
                    </Link>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
