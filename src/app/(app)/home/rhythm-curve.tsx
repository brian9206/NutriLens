"use client";

import { useMemo, useRef, useState } from "react";
import { Activity, Droplets } from "lucide-react";
import { useLocale, useT } from "@/lib/i18n/provider";
import { formatNumber } from "@/lib/utils";
import { cn } from "@/lib/utils";
import type { DiaryEntryDto, DiaryTarget, WaterEntryDto } from "@/lib/diary/types";

const W = 720;
const H = 200;
const PL = 40;
const PR = 16;
const PT = 18;
const PB = 26;
const PLOT_W = W - PL - PR;
const PLOT_H = H - PT - PB;

function hourInTimezone(iso: string, timezone: string) {
  const hour = Number(
    new Intl.DateTimeFormat("en-US", {
      hour: "numeric",
      hour12: false,
      timeZone: timezone,
    }).format(new Date(iso)),
  );
  return hour % 24;
}

function curvePath(points: Array<[number, number]>) {
  if (!points.length) return "";
  let d = `M ${points[0][0]} ${points[0][1]}`;
  for (let i = 1; i < points.length; i += 1) {
    const [x0, y0] = points[i - 1];
    const [x1, y1] = points[i];
    const mid = (x0 + x1) / 2;
    d += ` C ${mid} ${y0}, ${mid} ${y1}, ${x1} ${y1}`;
  }
  return d;
}

export function RhythmCurve({
  logs,
  water,
  showWater,
  timezone,
  target,
  initialHour,
}: {
  logs: DiaryEntryDto[];
  water: WaterEntryDto[];
  showWater: boolean;
  timezone: string;
  target: DiaryTarget;
  initialHour: number;
}) {
  const t = useT();
  const locale = useLocale();
  const svgRef = useRef<SVGSVGElement | null>(null);
  const dragging = useRef(false);
  const [scrubHour, setScrubHour] = useState(initialHour);
  const [showIntake, setShowIntake] = useState(true);
  const [showHydration, setShowHydration] = useState(showWater);

  const hourly = useMemo(() => {
    const intake = Array.from({ length: 24 }, () => 0);
    const hydration = Array.from({ length: 24 }, () => 0);
    for (const log of logs) {
      if (log.calories === null) continue;
      intake[hourInTimezone(log.consumedAt, timezone)] += log.calories;
    }
    for (const entry of water) {
      hydration[hourInTimezone(entry.consumedAt, timezone)] += entry.amountMl;
    }
    return { intake, hydration };
  }, [logs, water, timezone]);

  const activeWindow = useMemo(() => {
    const hours: number[] = [];
    logs.forEach((log) => {
      if (log.calories !== null && log.calories > 0) hours.push(hourInTimezone(log.consumedAt, timezone));
    });
    if (showWater) {
      water.forEach((entry) => {
        if (entry.amountMl > 0) hours.push(hourInTimezone(entry.consumedAt, timezone));
      });
    }
    if (!hours.length) return null;
    return { start: Math.min(...hours), end: Math.max(...hours) };
  }, [logs, water, showWater, timezone]);

  const peakIntake = Math.max(0, ...hourly.intake);
  const peakHydration = Math.max(0, ...hourly.hydration);
  const x = (hour: number) => PL + (hour / 23) * PLOT_W;
  const y = (value: number, peak: number) =>
    peak > 0 ? PT + PLOT_H - (value / peak) * PLOT_H : PT + PLOT_H;

  const intakePoints: Array<[number, number]> = hourly.intake.map((value, hour) => [
    x(hour),
    y(value, peakIntake),
  ]);
  const hydrationPoints: Array<[number, number]> = hourly.hydration.map((value, hour) => [
    x(hour),
    y(value, peakHydration),
  ]);

  function scrubFromEvent(event: React.PointerEvent<SVGSVGElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    if (!rect.width) return;
    const viewX = ((event.clientX - rect.left) / rect.width) * W;
    const hour = Math.round(((viewX - PL) / PLOT_W) * 23);
    setScrubHour(Math.min(23, Math.max(0, hour)));
  }

  function onPointerDown(event: React.PointerEvent<SVGSVGElement>) {
    dragging.current = true;
    event.currentTarget.setPointerCapture(event.pointerId);
    scrubFromEvent(event);
  }

  function onPointerMove(event: React.PointerEvent<SVGSVGElement>) {
    if (dragging.current) scrubFromEvent(event);
  }

  function onPointerUp(event: React.PointerEvent<SVGSVGElement>) {
    dragging.current = false;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  }

  const scrubIntake = hourly.intake[scrubHour];
  const scrubHydration = hourly.hydration[scrubHour];
  const hasScrubValue = (showIntake && scrubIntake > 0) || (showWater && showHydration && scrubHydration > 0);

  return (
    <section className="border-b border-hairline px-5 py-5 md:px-7">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <Activity className="mt-0.5 size-4 text-accent" aria-hidden />
          <div>
            <h2 className="font-display text-base font-bold tracking-tight text-ink">{t("home.rhythmTitle")}</h2>
            <p className="mt-0.5 text-xs text-subtle">{t("home.rhythmCopy")}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            aria-pressed={showIntake}
            onClick={() => setShowIntake((value) => !value)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-sm border px-2 py-1 font-mono text-[10px] uppercase tracking-wider transition-colors",
              showIntake
                ? "border-accent/40 bg-accent/10 text-accent"
                : "border-hairline bg-raised text-faint hover:text-subtle",
            )}
          >
            <span className="h-1 w-3 rounded-full bg-accent" aria-hidden />
            {t("home.intakeTrace")}
          </button>
          {showWater && (
            <button
              type="button"
              aria-pressed={showHydration}
              onClick={() => setShowHydration((value) => !value)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-sm border px-2 py-1 font-mono text-[10px] uppercase tracking-wider transition-colors",
                showHydration
                  ? "border-recovery/40 bg-recovery/10 text-recovery"
                  : "border-hairline bg-raised text-faint hover:text-subtle",
              )}
            >
              <Droplets className="size-3" aria-hidden />
              {t("home.hydrationTrace")}
            </button>
          )}
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-wider text-faint">
        <span>
          {activeWindow
            ? t("home.activeWindow", {
                start: t("home.scrubHour", { hour: String(activeWindow.start).padStart(2, "0") }),
                end: t("home.scrubHour", { hour: String(activeWindow.end).padStart(2, "0") }),
              })
            : t("home.activeWindowUnset")}
        </span>
        <span className="tabular-nums">
          {target ? t("home.target") + " " + formatNumber(target.calories, 0, locale) + " " + t("common.kcal") : t("home.targetNotSet")}
          {showWater && target ? ` · ${(target.hydrationMl / 1000).toFixed(2)} ${t("common.liters")}` : ""}
        </span>
      </div>

      <div className="mt-3">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${W} ${H}`}
          className="w-full touch-none select-none"
          role="img"
          aria-label={t("home.rhythmTitle")}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        >
          <defs>
            <linearGradient id="solstice-intake" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FBBF24" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#FBBF24" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="solstice-hydration" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#2DD4BF" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#2DD4BF" stopOpacity="0" />
            </linearGradient>
          </defs>

          {[0, 0.5, 1].map((ratio) => {
            const gridY = PT + PLOT_H * ratio;
            return (
              <line
                key={ratio}
                x1={PL}
                x2={W - PR}
                y1={gridY}
                y2={gridY}
                stroke="#262B32"
                strokeWidth="1"
              />
            );
          })}
          {[0, 6, 12, 18, 23].map((hour) => (
            <g key={hour}>
              <line
                x1={x(hour)}
                x2={x(hour)}
                y1={PT}
                y2={PT + PLOT_H}
                stroke="#262B32"
                strokeOpacity="0.45"
                strokeWidth="1"
              />
              <text
                x={x(hour)}
                y={H - 8}
                textAnchor={hour === 0 ? "start" : hour === 23 ? "end" : "middle"}
                className="fill-faint font-mono text-[9px] tabular-nums"
              >
                {String(hour).padStart(2, "0")}
              </text>
            </g>
          ))}

          {activeWindow && (
            <rect
              x={x(activeWindow.start)}
              y={PT}
              width={Math.max(2, x(activeWindow.end) - x(activeWindow.start))}
              height={PLOT_H}
              fill="#FBBF24"
              fillOpacity="0.06"
            />
          )}

          {showIntake && peakIntake > 0 && (
            <>
              <path
                d={`${curvePath(intakePoints)} L ${x(23)} ${PT + PLOT_H} L ${x(0)} ${PT + PLOT_H} Z`}
                fill="url(#solstice-intake)"
              />
              <path
                d={curvePath(intakePoints)}
                fill="none"
                stroke="#FBBF24"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </>
          )}

          {showWater && showHydration && peakHydration > 0 && (
            <>
              <path
                d={`${curvePath(hydrationPoints)} L ${x(23)} ${PT + PLOT_H} L ${x(0)} ${PT + PLOT_H} Z`}
                fill="url(#solstice-hydration)"
              />
              <path
                d={curvePath(hydrationPoints)}
                fill="none"
                stroke="#2DD4BF"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </>
          )}

          <line
            x1={x(scrubHour)}
            x2={x(scrubHour)}
            y1={PT}
            y2={PT + PLOT_H}
            stroke="#FBBF24"
            strokeOpacity="0.55"
            strokeDasharray="3 3"
          />
          {showIntake && (
            <circle
              cx={x(scrubHour)}
              cy={y(scrubIntake, peakIntake)}
              r="4"
              fill="#101214"
              stroke="#FBBF24"
              strokeWidth="2"
            />
          )}
          {showWater && showHydration && (
            <circle
              cx={x(scrubHour)}
              cy={y(scrubHydration, peakHydration)}
              r="4"
              fill="#101214"
              stroke="#2DD4BF"
              strokeWidth="2"
            />
          )}
        </svg>
      </div>

      <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[11px] uppercase tracking-wider tabular-nums">
        <span className="font-semibold text-accent">
          {t("home.scrubHour", { hour: String(scrubHour).padStart(2, "0") })}
        </span>
        {showIntake && (
          <span className="text-ink">{t("home.scrubReadoutKcal", { amount: formatNumber(scrubIntake, 0, locale) })}</span>
        )}
        {showWater && showHydration && (
          <span className="text-recovery">
            {t("home.scrubReadoutMl", { amount: formatNumber(scrubHydration, 0, locale) })}
          </span>
        )}
        {!hasScrubValue && <span className="normal-case tracking-normal text-faint">{t("home.scrubEmpty")}</span>}
      </div>

      <input
        type="range"
        min={0}
        max={23}
        step={1}
        value={scrubHour}
        onChange={(event) => setScrubHour(Number(event.target.value))}
        aria-label={t("home.scrubLabel")}
        className="mt-2 h-1 w-full cursor-pointer accent-[#FBBF24]"
      />
    </section>
  );
}
