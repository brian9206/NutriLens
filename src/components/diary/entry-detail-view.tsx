import Link from "next/link";
import type { ReactNode } from "react";
import { AlertTriangle, ArrowLeft, Info, X } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/misc";
import { NutriScore } from "@/components/ui/nutri-score";
import { PhotoLightbox } from "@/components/ui/photo-lightbox";
import { formatDateTime, formatNumber } from "@/lib/utils";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { createTranslator } from "@/lib/i18n/t";
import { mealLabel, provenanceLabel, sourceLabel } from "@/lib/i18n/labels";
import { nonAllergenReviewNotes } from "@/lib/nutrition/calculations";
import type { Locale } from "@/lib/i18n/config";
import type { DiaryEntryDto } from "@/lib/diary/types";
import type { ScanDto } from "@/lib/scans/dto";

/**
 * One page for one food: the diary entry, plus the scan analysis it came from.
 *
 * The owner's page and the public share page render this same view. Everything that needs a
 * session — the edit form, the bookmark/share/delete actions, the back arrow, the owner's allergen
 * matches — arrives through props, so the public copy cannot leak them and the two pages cannot
 * drift apart.
 */
export async function EntryDetailView({
  entry,
  scan,
  timezone,
  locale,
  backHref = null,
  mediaSrc,
  showAllergens = true,
  banner,
  owner,
  closeHref = null,
  note,
  editor,
  actions,
  footnote,
}: {
  entry: DiaryEntryDto;
  scan: ScanDto | null;
  timezone: string;
  locale: Locale;
  /** Where the back arrow goes; `null` hides it (a share link has nowhere to go back to). */
  backHref?: string | null;
  /** Photo URL. Omitted → the owner's session-gated media route; `null` → no photo. */
  mediaSrc?: string | null;
  /** Allergen matches are computed against the owner's list, so the share page turns this off. */
  showAllergens?: boolean;
  /** Pill over the photo, on the left; the share page names the page with it. */
  banner?: ReactNode;
  /** Who shared the food, shown at the top right of the photo. Only the share page sets it. */
  owner?: { name: string; image: string | null };
  /** Close button shown at the top right; only the share page passes it. */
  closeHref?: string | null;
  /** Small print under the numbers ("these numbers count toward your day"). */
  note?: string;
  editor?: ReactNode;
  actions?: ReactNode;
  footnote?: ReactNode;
}) {
  const dict = await getDictionary(locale);
  const t = createTranslator(locale, dict);
  const d = dict.diary;
  const food = scan?.current ?? null;
  const photo = mediaSrc === undefined ? (entry.mediaId ? `/api/media/${entry.mediaId}` : null) : mediaSrc;
  const amount =
    entry.servingQuantity !== null
      ? t("diary.servingCount", { count: entry.servingQuantity })
      : entry.consumedGrams !== null
        ? `${formatNumber(entry.consumedGrams, 0, locale)} ${dict.common.grams}`
        : entry.servingDescription;
  const macros: [string, number | null, string, string][] = [
    [dict.scanDetail.protein, entry.proteinGrams, "bg-emerald-500", dict.common.grams],
    [dict.scanDetail.carbs, entry.carbsGrams, "bg-cyan-500", dict.common.grams],
    [dict.scanDetail.fats, entry.fatsGrams, "bg-amber-500", dict.common.grams],
    [dict.scanDetail.fiber, entry.fiberGrams, "bg-violet-500", dict.common.grams],
    [dict.scanDetail.sugar, entry.sugarGrams, "bg-rose-500", dict.common.grams],
    [dict.scanDetail.sodiumMg, entry.sodiumMg, "bg-zinc-500", dict.common.milligrams],
  ];
  return (
    <div className="page-shell pt-0 lg:pt-8">
      <div className="relative -mx-5 mb-5 h-56 overflow-hidden bg-gradient-to-br from-amber-500/20 to-zinc-900 sm:-mx-6 md:mx-0 md:h-72 md:rounded-2xl lg:h-80 xl:h-96">
        {photo ? (
          <PhotoLightbox
            src={photo}
            alt={entry.foodName}
            className="h-full w-full"
          />
        ) : (
          <div className="grid size-full place-items-center text-5xl">🥗</div>
        )}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-zinc-950 via-transparent to-zinc-950/30" />
        {backHref && (
          <Link
            href={backHref}
            aria-label={d.backToDiary}
            className="absolute left-4 top-4 grid size-11 place-items-center rounded-full bg-zinc-950/75 text-zinc-200 backdrop-blur"
          >
            <ArrowLeft className="size-5" />
          </Link>
        )}
        {(banner || owner || closeHref) && (
          <div
            className={`absolute top-4 flex items-start justify-end gap-2 ${backHref ? "left-20 right-4" : "inset-x-4"}`}
          >
            {banner && (
              <div className="mr-auto rounded-full bg-zinc-950/75 px-3 py-1.5 backdrop-blur">
                {banner}
              </div>
            )}
            {owner && (
              <div className="flex min-w-0 items-center gap-2 rounded-full bg-zinc-950/75 py-1 pl-1 pr-3 backdrop-blur">
                <Avatar name={owner.name} src={owner.image} className="size-7 text-[12px]" />
                <span className="truncate text-xs font-semibold text-zinc-200">{owner.name}</span>
              </div>
            )}
            {closeHref && (
              <Link
                href={closeHref}
                aria-label={dict.common.close}
                className="grid size-9 shrink-0 place-items-center rounded-full bg-zinc-950/75 text-zinc-200 backdrop-blur transition-colors hover:bg-zinc-900/85 hover:text-zinc-50"
              >
                <X className="size-4" aria-hidden />
              </Link>
            )}
          </div>
        )}
        <div className="absolute inset-x-5 bottom-4 flex items-end justify-between gap-2">
          <div>
            <Badge className="bg-amber-500/10 text-amber-300">
              {mealLabel(entry.meal, t)}
            </Badge>
            <p className="mt-2 text-[12px] text-zinc-400">
              {formatDateTime(entry.consumedAt, timezone, locale)}
            </p>
          </div>
          {food?.rating && <NutriScore rating={food.rating} />}
        </div>
      </div>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-display text-3xl font-extrabold tracking-tight md:text-4xl">
            {entry.foodName}
          </h1>
          {food?.brand && (
            <p className="mt-1 text-sm text-zinc-400">{food.brand}</p>
          )}
        </div>
      </div>
      <div className="mt-2 flex flex-wrap gap-1">
        {entry.scanId ? (
          <Badge className="bg-amber-500/10 text-amber-300">
            {t("diary.fromScan", {
              source: food ? sourceLabel(scan!.source, t) : d.scanned,
            })}
          </Badge>
        ) : (
          <Badge className="bg-zinc-800 text-zinc-300">{d.manualEntry}</Badge>
        )}
        {food && <Badge>{provenanceLabel(food.provenance, t, scan?.modelAlias)}</Badge>}
        {food?.confidence !== null && food?.confidence !== undefined && (
          <Badge>
            {t("scanDetail.confidence", {
              percent: Math.round(food.confidence * 100),
            })}
          </Badge>
        )}
        {entry.edited && (
          <Badge className="bg-amber-500/10 text-amber-300">{d.edited}</Badge>
        )}
        {entry.archived && (
          <Badge className="border-zinc-700 bg-zinc-800 text-zinc-300">{d.archived}</Badge>
        )}
      </div>

      <section className="mt-4 rounded-2xl border border-zinc-800 bg-zinc-900 p-5 md:p-6">
        <div className="md:grid md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] md:items-start md:gap-6">
          <div>
            <p className="text-[12px] font-bold uppercase tracking-widest text-zinc-500">
              {t("diary.caloriesHeader", { serving: amount })}
            </p>
            <p className="mt-1 font-display text-5xl font-extrabold tabular">
              {formatNumber(entry.calories, 0, locale)}{" "}
              <span className="text-sm font-medium text-zinc-400">
                {dict.common.kcal}
              </span>
            </p>
          </div>
          <div className="mt-5 grid grid-cols-3 gap-2 sm:grid-cols-6 md:mt-0 md:grid-cols-3">
            {macros.map(([label, value, color, unit]) => (
              <div
                key={label}
                className="rounded-xl bg-zinc-800 p-2.5 text-center"
              >
                <p className="font-display text-lg font-bold tabular">
                  {formatNumber(value, 1, locale)}{" "}
                  <span className="text-xs font-medium text-zinc-400">
                    {unit}
                  </span>
                </p>
                <p className="text-[12px] uppercase tracking-wide text-zinc-500">
                  {label}
                </p>
                <div className={`mt-1 h-0.5 rounded ${color}`} />
              </div>
            ))}
          </div>
        </div>
        {food?.rating && (
          <p className="mt-3 flex gap-2 text-[12px] leading-4 text-zinc-500">
            <Info className="mt-0.5 size-3 shrink-0" />
            {dict.scanDetail.ratingDisclaimer}
          </p>
        )}
        {note && (
          <p className="mt-3 text-[12px] leading-4 text-zinc-500">{note}</p>
        )}
      </section>

      {editor && <div className="mt-4">{editor}</div>}

      {showAllergens && scan?.narrative?.allergenConflicts.length ? (
        <div
          role="alert"
          className="mt-4 rounded-xl border border-red-500/20 bg-red-500/10 p-3"
        >
          <p className="flex items-center gap-2 text-sm font-bold text-red-200">
            <AlertTriangle className="size-4" />
            {dict.scanDetail.allergenConflictTitle}
          </p>
          <p className="mt-1 text-xs text-red-300">
            {t("scanDetail.allergenConflictBody", {
              list: scan.narrative.allergenConflicts.join(", "),
            })}
          </p>
        </div>
      ) : showAllergens && scan?.narrative?.allergenStatus === "UNKNOWN" ? (
        <div className="mt-4 rounded-xl bg-amber-500/10 p-3 text-xs text-amber-300">
          {dict.scanDetail.allergenUnknown}
        </div>
      ) : null}
      {food && (
        <ScanAnalysis
          scan={scan!}
          food={food}
          locale={locale}
          showAllergens={showAllergens}
        />
      )}
      {actions}
      {footnote && (
        <p className="mt-5 text-center text-[12px] leading-4 text-zinc-600">
          {footnote}
        </p>
      )}

    </div>
  );
}

/**
 * What the scan reported, kept read-only and expanded by default: it is the provenance of the entry above,
 * not a second set of numbers competing with it.
 */
async function ScanAnalysis({
  scan,
  food,
  locale,
  showAllergens,
}: {
  scan: ScanDto;
  food: NonNullable<ScanDto["current"]>;
  locale: Locale;
  showAllergens: boolean;
}) {
  const dict = await getDictionary(locale);
  const t = createTranslator(locale, dict);
  const d = dict.scanDetail;
  const reviewNotes = showAllergens
    ? food.fieldsNeedingReview
    : nonAllergenReviewNotes(food.fieldsNeedingReview);
  return (
    <details
      open
      className="mt-5 rounded-2xl border border-zinc-800 bg-zinc-900 p-4"
    >
      <summary className="cursor-pointer font-display text-lg font-bold">
        {dict.diary.analysisTitle}
      </summary>
      {scan.narrative && (
        <section className="mt-3 rounded-xl border border-amber-500/20 bg-amber-500/5 p-4">
          <p className="text-sm italic leading-6 text-zinc-300">
            “{scan.narrative.summary}”
          </p>
          <div className="mt-3 flex flex-wrap gap-1">
            {scan.narrative.tags.map((tag) => (
              <Badge key={tag}>{tag}</Badge>
            ))}
          </div>
        </section>
      )}

      <div className="mt-3 rounded-xl bg-zinc-800 p-4">
        <p className="text-[12px] font-bold uppercase tracking-widest text-zinc-500">
          {t("scanDetail.caloriesHeader", { serving: food.servingDescription })}
        </p>
        <p className="mt-1 font-display text-3xl font-extrabold tabular">
          {formatNumber(food.calories, 0, locale)}{" "}
          <span className="text-xs font-medium text-zinc-400">
            {dict.common.kcal}
          </span>
        </p>
        <p className="mt-1 text-[12px] text-zinc-500">
          {food.basis === "PER_100G" ? d.per100g : d.perServing}
        </p>
        <div className="mt-3 grid grid-cols-4 gap-1 text-center text-[12px]">
          <Metric
            label={dict.scanDetail.protein}
            value={food.proteinGrams}
            locale={locale}
          />
          <Metric
            label={dict.scanDetail.carbs}
            value={food.carbsGrams}
            locale={locale}
          />
          <Metric
            label={dict.scanDetail.fats}
            value={food.fatsGrams}
            locale={locale}
          />
          <Metric
            label={dict.scanDetail.sugar}
            value={food.sugarGrams}
            locale={locale}
          />
        </div>
      </div>


      {food.micronutrients.length > 0 && (
        <section className="mt-4">
          <h3 className="font-display text-base font-bold">
            {d.vitaminsTitle}
          </h3>
          <div className="mt-2 grid grid-cols-2 gap-2 md:grid-cols-3">
            {food.micronutrients.map((micro) => (
              <div key={micro.name} className="rounded-xl bg-zinc-800 p-3">
                <p className="text-xs text-zinc-400">{micro.name}</p>
                <p className="mt-1 font-display text-lg font-bold tabular">
                  {formatNumber(micro.amount, 2, locale)} {micro.unit}
                </p>
                {micro.percentDailyValue != null && (
                  <p className="text-[12px] text-zinc-600">
                    {t("scanDetail.percentDv", {
                      percent: micro.percentDailyValue,
                    })}
                  </p>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {scan.narrative && scan.narrative.ingredients.length > 0 && (
        <section className="mt-4">
          <h3 className="font-display text-base font-bold">
            {d.ingredientsTitle}
          </h3>
          <p className="mb-2 text-xs text-zinc-500">{d.ingredientsHint}</p>
          <div className="space-y-1.5">
            {scan.narrative.ingredients.map((ingredient, index) => (
              <details
                open
                key={`${ingredient.text}-${index}`}
                className="rounded-xl border border-zinc-800 bg-zinc-800 p-3"
              >
                <summary className="min-h-6 cursor-pointer text-sm text-zinc-200">
                  {ingredient.localizedName || ingredient.text}
                </summary>
                <div className="mt-2 border-t border-zinc-700 pt-2 text-xs leading-5 text-zinc-400">
                  <p>{ingredient.plainName || d.plainNameMissing}</p>
                  {ingredient.eNumber && (
                    <p className="mt-1 text-amber-300">
                      {t("scanDetail.additiveWarning", {
                        eNumber: ingredient.eNumber,
                      })}
                    </p>
                  )}
                </div>
              </details>
            ))}
          </div>
        </section>
      )}

      {scan.narrative?.alternatives.length ? (
        <details open className="mt-4">
          <summary className="cursor-pointer font-display text-base font-bold">
            {d.compareAlternatives}
          </summary>
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            {scan.narrative.alternatives.map((alt) => (
              <div key={alt.name} className="rounded-xl bg-zinc-800 p-3">
                <p className="text-sm font-bold text-amber-300">{alt.name}</p>
                <p className="mt-1 text-xs text-zinc-400">{alt.reason}</p>
                <div className="mt-2 grid grid-cols-4 gap-1 text-center text-[12px]">
                  <Metric
                    label={dict.common.kcal}
                    value={alt.calories}
                    locale={locale}
                  />
                  <Metric label="P" value={alt.proteinGrams} locale={locale} />
                  <Metric label="C" value={alt.carbsGrams} locale={locale} />
                  <Metric label="F" value={alt.fatsGrams} locale={locale} />
                </div>
                {showAllergens && (
                  <p
                    className={`mt-2 text-[12px] ${alt.allergens?.length ? "text-red-300" : "text-zinc-500"}`}
                  >
                    {alt.allergens?.length
                      ? t("scanDetail.allergenConflictPrefix", {
                          list: alt.allergens.join(", "),
                        })
                      : d.ingredientSafetyOk}
                  </p>
                )}
              </div>
            ))}
          </div>
        </details>
      ) : null}


      {scan.narrative && (
        <section className="mt-4 rounded-xl bg-zinc-800 p-4">
          <h3 className="font-display text-base font-bold">
            {d.aiInsightTitle}
          </h3>
          <p className="mt-2 text-xs leading-5 text-zinc-400">
            {scan.narrative.healthInsight}
          </p>
        </section>
      )}

      {reviewNotes.length > 0 && (
        <section className="mt-4">
          <h3 className="font-display text-base font-bold">
            {dict.diary.verifyTitle}
          </h3>
          <ul className="mt-2 space-y-1">
            {reviewNotes.map((reviewNote) => (
              <li
                key={reviewNote}
                className="rounded-lg bg-amber-500/10 px-2.5 py-2 text-[13px] leading-4 text-amber-300"
              >
                {reviewNote}
              </li>
            ))}
          </ul>
        </section>
      )}
    </details>
  );
}

async function Metric({
  label,
  value,
  locale,
}: {
  label: string;
  value: number | null;
  locale: Locale;
}) {
  return (
    <div>
      <p className="font-bold text-zinc-200">
        {formatNumber(value, 1, locale)}
      </p>
      <p className="text-zinc-600">{label}</p>
    </div>
  );
}

