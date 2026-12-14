import Link from "next/link";
import { ArrowLeft, Search } from "lucide-react";
import { requireUser } from "@/lib/auth/require-user";
import { getHistory } from "@/lib/diary/queries";
import { AppHeader } from "@/components/navigation/app-header";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { toLocale } from "@/lib/i18n/config";
import { createTranslator } from "@/lib/i18n/t";
import { mealLabel } from "@/lib/i18n/labels";
import { MEAL_VALUES } from "@/lib/diary/edit";
import { EntryCard } from "../entry-card";
import { AttentionCards } from "../attention-cards";

export const metadata = { title: "Diary history" };
export const dynamic = "force-dynamic";

/**
 * Everything you logged, newest first. This replaces the separate scan archive: search and the
 * bookmarked filter now run against diary entries, which is what the user actually recorded.
 */
export default async function DiaryHistoryPage({ searchParams }: { searchParams: Promise<{ q?: string; meal?: string; bookmarked?: string; cursor?: string }> }) {
  const user = await requireUser();
  const locale = toLocale(user.locale);
  const dict = await getDictionary(locale);
  const t = createTranslator(locale, dict);
  const d = dict.diary;
  const params = await searchParams;
  const meal = MEAL_VALUES.find((value) => value === params.meal);
  const bookmarked = params.bookmarked === "true";
  const history = await getHistory(user.id, { q: params.q?.trim() || undefined, meal, bookmarked, cursor: params.cursor });
  const nextQuery = new URLSearchParams({
    ...(params.q ? { q: params.q } : {}), ...(meal ? { meal } : {}), ...(bookmarked ? { bookmarked: "true" } : {}),
    cursor: history.nextCursor ?? "",
  }).toString();

  return <><AppHeader name={user.name} image={user.image} /><div className="page-shell">
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0"><h1 className="font-display text-3xl font-extrabold tracking-tight">{d.historyTitle}</h1><p className="mt-1 text-sm text-zinc-400">{d.historyCopy}</p></div>
      <Link href="/diary" className="inline-flex min-h-11 items-center gap-1 text-xs text-zinc-400"><ArrowLeft className="size-4" />{d.diaryBack}</Link>
    </div>
    <form className="mt-5 grid gap-2 md:grid-cols-[minmax(0,1fr)_auto] md:items-start" action="/diary/history">
      <div className="relative"><Search className="absolute left-3 top-3.5 size-4 text-zinc-500" /><Input name="q" defaultValue={params.q} placeholder={d.historySearch} className="pl-9" /></div>
      <div className="flex gap-2">
        <select name="meal" defaultValue={meal ?? ""} aria-label={d.meal} className="h-11 min-w-0 flex-1 rounded-xl border border-zinc-800 bg-zinc-900 px-3 text-xs text-zinc-300 md:w-40 md:flex-none">
          <option value="">{d.allMeals}</option>
          {MEAL_VALUES.map((value) => <option key={value} value={value}>{mealLabel(value, t)}</option>)}
        </select>
        <select name="bookmarked" defaultValue={bookmarked ? "true" : ""} aria-label={d.historyBookmarked} className="h-11 min-w-0 flex-1 rounded-xl border border-zinc-800 bg-zinc-900 px-3 text-xs text-zinc-300 md:w-36 md:flex-none">
          <option value="">{d.allEntries}</option><option value="true">{d.historyBookmarked}</option>
        </select>
        <Button type="submit" variant="secondary" className="shrink-0">{d.filter}</Button>
      </div>
    </form>
    <AttentionCards scans={history.attention} timezone={user.timezone} />
    <div className="mt-5 grid gap-2 xl:grid-cols-2">{history.entries.map((entry) => <EntryCard key={entry.id} entry={entry} timezone={user.timezone} locale={locale} />)}</div>
    {!history.entries.length && <div className="mt-5"><EmptyState title={d.historyEmptyTitle} description={params.q ? d.historyEmptySearch : d.emptyCopy} action={<Button asChild><Link href="/scanner">{dict.home.scanFood}</Link></Button>} /></div>}
    <div className="mt-5 flex justify-between">
      {params.cursor && <Button asChild variant="outline"><Link href="/diary/history">{d.historyFirstPage}</Link></Button>}
      {history.hasMore && <Button asChild variant="secondary"><Link href={`/diary/history?${nextQuery}`}>{d.historyNextPage}</Link></Button>}
    </div>
  </div></>;
}
