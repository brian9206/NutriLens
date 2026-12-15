import Link from "next/link";
import { ImageIcon } from "lucide-react";
import { Badge } from "@/components/ui/misc";
import { NutriScoreBadge } from "@/components/ui/nutri-score";
import { formatDateTime, formatNumber } from "@/lib/utils";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { createTranslator } from "@/lib/i18n/t";
import type { Locale } from "@/lib/i18n/config";
import type { DiaryEntryDto } from "@/lib/diary/types";
import { DeleteEntry } from "./delete-entry";

/**
 * One logged food. Shared by the day view and the history list so an entry always looks the same,
 * and always opens the same editable detail page.
 */
export async function EntryCard({ entry, timezone, locale }: { entry: DiaryEntryDto; timezone: string; locale: Locale }) {
  const dict = await getDictionary(locale);
  const t = createTranslator(locale, dict);
  const amount = entry.servingQuantity !== null
    ? t("diary.servingCount", { count: entry.servingQuantity })
    : entry.consumedGrams !== null
      ? `${formatNumber(entry.consumedGrams, 0, locale)} ${dict.common.grams}`
      : entry.servingDescription;
  return <div className="flex items-stretch gap-1 rounded-lg border border-hairline bg-panel">
    <Link href={`/diary/${entry.id}`} className="flex min-h-20 min-w-0 flex-1 items-center gap-3 p-3">
      <span className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-md border border-hairline bg-raised text-faint">
        {entry.mediaId ? <img src={`/api/media/${entry.mediaId}?thumb=1`} alt="" className="size-full object-cover" /> : <ImageIcon className="size-4" />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold text-ink">{entry.foodName}</span>
        <span className="mt-1 block text-[12px] tabular-nums text-faint">{formatDateTime(entry.consumedAt, timezone, locale)} · {amount}</span>
        <span className="mt-2 flex flex-wrap gap-1">
          <Badge>P {formatNumber(entry.proteinGrams, 1, locale)}{dict.common.grams}</Badge>
          <Badge>C {formatNumber(entry.carbsGrams, 1, locale)}{dict.common.grams}</Badge>
          <Badge>F {formatNumber(entry.fatsGrams, 1, locale)}{dict.common.grams}</Badge>
          {entry.edited && <Badge className="border-accent/30 bg-accent/10 text-accent">{t("diary.edited")}</Badge>}
          {entry.bookmarked && <Badge className="border-recovery/30 bg-recovery/10 text-recovery">{t("actions.saved")}</Badge>}
        </span>
      </span>
      <span className="flex shrink-0 items-center gap-2">
        {entry.rating && <NutriScoreBadge rating={entry.rating} />}
        <span className="text-right">
          <span className="block text-base font-semibold tabular-nums text-accent">{formatNumber(entry.calories, 0, locale)}</span>
          <span className="block text-[12px] uppercase tracking-wider text-faint">{dict.common.kcal}</span>
        </span>
      </span>
    </Link>
    <div className="flex items-center pr-1.5"><DeleteEntry entryId={entry.id} foodName={entry.foodName} /></div>
  </div>;
}
