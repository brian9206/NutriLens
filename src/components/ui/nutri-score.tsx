import { cn, formatNumber } from "@/lib/utils";

/**
 * The A+–E food grade drawn the way a Nutri-Score label is: a horizontal ribbon of five
 * interlocking chevrons running A (best) to E, with this entry's chevron outlined and its
 * letter enlarged. A+ shares the A chevron so the ribbon keeps five steps.
 *
 * The palette is Nutri-Score's visual language only — the grade itself is an AI estimate, which
 * is why the numbers below keep the disclaimer.
 */
const BANDS = [
  { letter: "A", color: "#038141", ink: "#FFFFFF" },
  { letter: "B", color: "#85BB2F", ink: "#101012" },
  { letter: "C", color: "#FECB02", ink: "#101012" },
  { letter: "D", color: "#EE8100", ink: "#101012" },
  { letter: "E", color: "#E63E11", ink: "#FFFFFF" },
] as const;

const CELL = 24;
const NOTCH = 5;
const HEIGHT = 26;
const X = (index: number) => index * CELL;

/** One chevron: flat on the left of the ribbon, pointed into the next cell's notch elsewhere. */
function chevron(index: number) {
  const x = X(index);
  const right = x + CELL;
  const points = [
    `M ${x} 0`,
    `L ${right} 0`,
    `L ${right + NOTCH} ${HEIGHT / 2}`,
    `L ${right} ${HEIGHT}`,
    `L ${x} ${HEIGHT}`,
  ];
  if (index > 0) points.push(`L ${x + NOTCH} ${HEIGHT / 2}`);
  return `${points.join(" ")} Z`;
}

export function nutriScoreBand(rating: string) {
  const normalized = rating.trim().toUpperCase();
  return BANDS.find((item) => item.letter === normalized.charAt(0));
}

/** Compact grade chip for list rows: just the letter in its band color. */
export function NutriScoreBadge({
  rating,
  className,
}: {
  rating: string;
  className?: string;
}) {
  const normalized = rating.trim().toUpperCase();
  const band = nutriScoreBand(normalized);
  if (!band) return null;
  return (
    <span
      className={cn(
        "inline-flex h-7 min-w-8 shrink-0 items-center justify-center rounded-sm px-2 text-sm font-extrabold leading-none",
        className,
      )}
      style={{ backgroundColor: band.color, color: band.ink }}
      title={`Nutri-Score ${normalized}`}
    >
      {normalized}
    </span>
  );
}

/**
 * The grade chip plus kcal column shared by every food list. Both columns have fixed widths so
 * the badge and the calorie digits line up vertically across rows regardless of the value shown.
 */
export function ListGradeKcal({
  rating,
  calories,
  locale,
  unit,
}: {
  rating: string | null;
  calories: number | null;
  locale: string;
  unit: string;
}) {
  return (
    <span className="flex shrink-0 items-center gap-2">
      <span className="flex w-8 justify-center">
        {rating && <NutriScoreBadge rating={rating} />}
      </span>
      <span className="block w-12 text-right">
        <span className="block text-sm font-semibold tabular-nums text-accent">
          {formatNumber(calories, 0, locale)}
        </span>
        <span className="block text-[12px] uppercase tracking-wider text-faint">
          {unit}
        </span>
      </span>
    </span>
  );
}

export function NutriScore({
  rating,
  className,
}: {
  rating: string;
  className?: string;
}) {
  const grade = rating.trim().toUpperCase().charAt(0);
  if (!BANDS.some((band) => band.letter === grade)) return null;
  return (
    <div
      className={cn(
        "inline-flex shrink-0 items-center backdrop-blur",
        className,
      )}
    >
      {/* One announcement instead of a ribbon of stray letters. */}
      <span className="sr-only">{rating}</span>
      <svg
        aria-hidden
        viewBox={`-1 -1 ${BANDS.length * CELL + NOTCH + 2} ${HEIGHT + 2}`}
        className="h-7 w-auto"
      >
        {BANDS.map((band, index) => (
          <path key={band.letter} d={chevron(index)} fill={band.color} />
        ))}
        {BANDS.map((band, index) => {
          const isActive = band.letter === grade;
          return (
            <g key={band.letter}>
              {/* Outlines ride above every fill so the next chevron cannot clip them. */}
              {isActive && (
                <path
                  d={chevron(index)}
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth={2}
                  strokeLinejoin="round"
                />
              )}
              <text
                x={X(index) + (CELL + NOTCH) / 2}
                y={HEIGHT / 2}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={isActive ? 16 : 8}
                fontWeight={800}
                fill={band.ink}
              >
                {isActive ? rating : band.letter}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
