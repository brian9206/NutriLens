"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Copy,
  Droplet,
  ImageIcon,
  Loader2,
  Plus,
  ScanLine,
  Trash2,
  Utensils,
} from "lucide-react";
import { Badge } from "@/components/ui/misc";
import { NutriScoreBadge } from "@/components/ui/nutri-score";
import { mealLabel } from "@/lib/i18n/labels";
import { useLocale, useT } from "@/lib/i18n/provider";
import { cn, formatNumber } from "@/lib/utils";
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

export function RhythmLedger({
  logs,
  water,
  showWater,
  timezone,
  busyKey,
  onDeleteLog,
  onDeleteWater,
  onLogAgain,
  onOpenDrawer,
}: {
  logs: DiaryEntryDto[];
  water: WaterEntryDto[];
  showWater: boolean;
  timezone: string;
  busyKey: string;
  onDeleteLog: (entry: DiaryEntryDto) => void;
  onDeleteWater: (entry: WaterEntryDto) => void;
  onLogAgain: (entry: DiaryEntryDto) => void;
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
    merged.sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());
    if (filter === "ALL") return merged;
    if (filter === "WATER") return merged.filter((row) => row.kind === "water");
    return merged.filter((row) => row.kind === "food" && row.entry.meal === filter);
  }, [logs, water, showWater, filter]);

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
            if (row.kind === "water") {
              const entry = row.entry;
              const busy = busyKey === `delete-water-${entry.id}`;
              return (
                <li
                  key={row.id}
                  className="grid grid-cols-[3.25rem_minmax(0,1fr)] gap-3 border-b border-hairline/70 px-5 py-3 last:border-b-0 md:px-7"
                >
                  <span className="pt-1 text-[13px] tabular-nums text-faint">{time}</span>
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
                    <button
                      type="button"
                      onClick={() => onDeleteWater(entry)}
                      disabled={busy}
                      aria-label={t("common.delete")}
                      className="grid size-8 shrink-0 place-items-center rounded-md text-faint transition-colors hover:bg-raised hover:text-red-300 disabled:opacity-40"
                    >
                      {busy ? <Loader2 className="size-3.5 animate-spin" /> : <Trash2 className="size-3.5" />}
                    </button>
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
            const deleting = busyKey === `delete-food-${entry.id}`;
            const duplicating = busyKey === `again-${entry.id}`;
            return (
              <li
                key={row.id}
                className="grid grid-cols-[3.25rem_minmax(0,1fr)] gap-3 border-b border-hairline/70 px-5 py-3 last:border-b-0 md:px-7"
              >
                <span className="pt-1 text-[13px] tabular-nums text-faint">{time}</span>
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
                    <div className="flex items-center gap-2 pr-2">
                      {entry.rating && <NutriScoreBadge rating={entry.rating} />}
                      <div className="text-right">
                        <p className="text-sm font-semibold tabular-nums text-accent">
                          {formatNumber(entry.calories, 0, locale)}
                        </p>
                        <p className="text-[12px] uppercase tracking-wider text-faint">
                          {t("common.kcal")}
                        </p>
                      </div>
                    </div>
                    <Link
                      href={`/diary/${entry.id}`}
                      aria-label={t("home.openEntry")}
                      className="grid size-8 place-items-center rounded-md text-faint transition-colors hover:bg-raised hover:text-ink"
                    >
                      <Utensils className="size-3.5" aria-hidden />
                    </Link>
                    <button
                      type="button"
                      onClick={() => onLogAgain(entry)}
                      disabled={duplicating}
                      aria-label={t("home.logAgain")}
                      title={t("home.logAgain")}
                      className="grid size-8 place-items-center rounded-md text-faint transition-colors hover:bg-raised hover:text-accent disabled:opacity-40"
                    >
                      {duplicating ? <Loader2 className="size-3.5 animate-spin" /> : <Copy className="size-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteLog(entry)}
                      disabled={deleting}
                      aria-label={t("common.delete")}
                      title={t("common.delete")}
                      className="grid size-8 place-items-center rounded-md text-faint transition-colors hover:bg-raised hover:text-red-300 disabled:opacity-40"
                    >
                      {deleting ? <Loader2 className="size-3.5 animate-spin" /> : <Trash2 className="size-3.5" />}
                    </button>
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
