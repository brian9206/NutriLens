import { cn, formatNumber } from "@/lib/utils";
import type { DailyCalories } from "@/lib/weekly/summary";
import { nutriScoreBand } from "@/components/ui/nutri-score";

const WIDTH = 320;
const HEIGHT = 180;
const PAD_LEFT = 34;
const PAD_RIGHT = 6;
const PAD_TOP = 12;
const PAD_BOTTOM = 24;

type Props = {
  days: DailyCalories[];
  locale: string;
  labels: { calories: string; target: string; partial: string; noTarget: string };
  variant?: "full" | "compact";
  showRatings?: boolean;
  className?: string;
};

/**
 * Bars for daily calories with a per-day target line. The line steps between
 * days because a target change mid-week applies only from its effective date.
 * Rendered as inline SVG so the chart needs no client bundle.
 */
export function WeekChart({
  days,
  locale,
  labels,
  variant = "full",
  showRatings = false,
  className,
}: Props) {
  const compact = variant === "compact";
  const width = compact ? 112 : WIDTH;
  const baseHeight = compact ? 40 : HEIGHT;
  const height = compact ? 40 : HEIGHT + (showRatings ? 24 : 0);
  const padLeft = compact ? 0 : PAD_LEFT;
  const padTop = compact ? 2 : PAD_TOP;
  const padBottom = compact ? 2 : PAD_BOTTOM;
  const plotWidth = width - padLeft - PAD_RIGHT;
  const plotHeight = baseHeight - padTop - padBottom;

  const peak = Math.max(
    1,
    ...days.map((day) => Math.max(day.calories, day.target ?? 0)),
  );
  const scale = (value: number) => padTop + plotHeight - (value / peak) * plotHeight;
  const slot = plotWidth / 7;
  const barWidth = slot * (compact ? 0.62 : 0.52);

  // A step line: each day holds its own target across that day's slot.
  const targetPoints = days
    .map((day, index) => {
      if (day.target === null) return null;
      const left = padLeft + slot * index;
      const y = scale(day.target);
      return `${left},${y} ${left + slot},${y}`;
    })
    .filter((segment): segment is string => segment !== null);

  const total = days.reduce((sum, day) => sum + day.calories, 0);
  const targetTotal = days.reduce((sum, day) => sum + (day.target ?? 0), 0);
  const summary = `${labels.calories}: ${formatNumber(total, 0, locale)}. ${
    days.some((day) => day.target !== null) ? `${labels.target}: ${formatNumber(targetTotal, 0, locale)}.` : labels.noTarget
  }`;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className={cn("w-full", className)}
      role="img"
      aria-label={summary}
      preserveAspectRatio={compact ? "none" : "xMidYMid meet"}
    >
      <title>{summary}</title>
      {!compact &&
        [0, 0.5, 1].map((ratio) => {
          const y = padTop + plotHeight * ratio;
          return (
            <g key={ratio}>
              <line x1={padLeft} x2={width - PAD_RIGHT} y1={y} y2={y} stroke="#262B32" strokeWidth="1" />
              <text x={padLeft - 5} y={y + 3} textAnchor="end" className="fill-zinc-500 text-[7px] tabular-nums">
                {formatNumber(Math.round(peak * (1 - ratio)), 0, locale)}
              </text>
            </g>
          );
        })}

      {days.map((day, index) => {
        const x = padLeft + slot * index + (slot - barWidth) / 2;
        const barHeight = Math.max(day.calories > 0 ? 1.5 : 0, (day.calories / peak) * plotHeight);
        const y = padTop + plotHeight - barHeight;
        return (
          <rect
            key={day.date}
            x={x}
            y={y}
            width={barWidth}
            height={barHeight}
            rx={compact ? 1 : 3}
            className={day.partial ? "fill-amber-400/70" : "fill-amber-500"}
          />
        );
      })}

      {targetPoints.length > 0 && (
        <polyline
          points={targetPoints.join(" ")}
          fill="none"
          stroke="#2DD4BF"
          strokeWidth={compact ? 1.5 : 2}
          strokeDasharray={compact ? undefined : "4 3"}
          strokeLinejoin="round"
        />
      )}

      {!compact &&
        days.map((day, index) => (
          <text
            key={day.date}
            x={padLeft + slot * index + slot / 2}
            y={baseHeight - 7}
            textAnchor="middle"
            className="fill-zinc-500 text-[7px] tabular-nums"
          >
            {new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: "UTC" }).format(
              new Date(`${day.date}T00:00:00.000Z`),
            )}
          </text>
        ))}

      {!compact &&
        showRatings &&
        days.map((day, index) => {
          const x = padLeft + slot * index + slot / 2;
          const normalized = day.rating?.trim().toUpperCase();
          const band = normalized ? nutriScoreBand(normalized) : undefined;
          if (!normalized || !band) {
            return (
              <text
                key={`rating-${day.date}`}
                x={x}
                y={baseHeight + 13}
                textAnchor="middle"
                dominantBaseline="central"
                className="fill-zinc-600 text-[7px]"
              >
                —
              </text>
            );
          }
          const badgeWidth = normalized === "A+" ? 17 : 15;
          const badgeHeight = 10;
          const badgeY = baseHeight + 4;
          return (
            <g key={`rating-${day.date}`}>
              <rect
                x={x - badgeWidth / 2}
                y={badgeY}
                width={badgeWidth}
                height={badgeHeight}
                rx={2}
                fill={band.color}
              />
              <text
                x={x}
                y={badgeY + badgeHeight / 2}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={6}
                fontWeight={800}
                fill={band.ink}
              >
                {normalized}
              </text>
            </g>
          );
        })}

      {!compact && days.some((day) => day.partial) && (
        <text x={padLeft} y={padTop - 2} className="fill-amber-400 text-[7px]">
          {labels.partial}
        </text>
      )}
    </svg>
  );
}
