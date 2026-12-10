import Link from "next/link";
import { ImageIcon } from "lucide-react";
import { Badge } from "@/components/ui/misc";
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
  return <div className="flex items-stretch gap-2 rounded-2xl border border-zinc-800 bg-zinc-900">
    <Link href={`/diary/${entry.id}`} className="flex min-h-20 min-w-0 flex-1 items-center gap-3 p-3">
      <span className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-xl bg-zinc-800 text-zinc-500">
        {entry.mediaId ? <img src={`/api/media/${entry.mediaId}?thumb=1`} alt="" className="size-full object-cover" /> : <ImageIcon className="size-5" />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-bold text-zinc-100">{entry.foodName}</span>
        <span className="mt-1 block text-xs text-zinc-500">{formatDateTime(entry.consumedAt, timezone, locale)} · {amount}</span>
        <span className="mt-2 flex flex-wrap gap-1">
          <Badge>P {formatNumber(entry.proteinGrams, 1, locale)}{dict.common.grams}</Badge>
          <Badge>C {formatNumber(entry.carbsGrams, 1, locale)}{dict.common.grams}</Badge>
          <Badge>F {formatNumber(entry.fatsGrams, 1, locale)}{dict.common.grams}</Badge>
          {entry.edited && <Badge className="bg-amber-500/10 text-amber-300">{t("diary.edited")}</Badge>}
          {entry.bookmarked && <Badge className="bg-violet-500/10 text-violet-300">{t("actions.saved")}</Badge>}
        </span>
      </span>
      <span className="shrink-0 text-right"><span className="block font-display text-base font-bold tabular">{formatNumber(entry.calories, 0, locale)}</span><span className="block text-[10px] text-zinc-500">{dict.common.kcal}</span></span>
    </Link>
    <div className="flex items-center pr-2"><DeleteEntry entryId={entry.id} foodName={entry.foodName} /></div>
  </div>;
}
