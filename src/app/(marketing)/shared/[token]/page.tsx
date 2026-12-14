import crypto from "node:crypto";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { formatNumber, formatDateTime } from "@/lib/utils";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { createTranslator } from "@/lib/i18n/t";
import { resolveLocale } from "@/lib/i18n/locale";

export const metadata = { title: "Shared nutrition", robots: { index: false, follow: false } };

export default async function SharedScanPage({ params }: { params: Promise<{ token: string }> }) {
  // A share link is opened by someone other than the owner, so the request locale
  // (Accept-Language / cookie) is the correct signal — never the owner's account locale.
  const locale = await resolveLocale();
  const dict = await getDictionary(locale);
  const t = createTranslator(locale, dict);
  const tokenHash = crypto.createHash("sha256").update((await params).token).digest("hex");
  const share = await prisma.sharedLink.findFirst({ where: { tokenHash, revokedAt: null, expiresAt: { gt: new Date() } } });
  if (!share) notFound();
  const scan = await prisma.scan.findFirst({
    where: { id: share.scanId, userId: share.userId },
    include: { narrative: true, versions: { where: { version: share.version }, take: 1 } },
  });
  const version = scan?.versions[0];
  if (!scan || !version) notFound();
  return (
    <article className="mx-auto max-w-md px-5 py-8 sm:max-w-2xl sm:px-8 lg:max-w-4xl lg:py-12">
      <p className="text-xs font-bold uppercase tracking-[0.2em] text-amber-400">{dict.shared.badge}</p>
      <h1 className="mt-3 font-display text-3xl font-extrabold tracking-tight md:text-4xl">{version.foodName}</h1>
      <p className="mt-1 text-sm text-zinc-400">{version.brand || scan.narrative?.summary}</p>
      <div className="mt-6 rounded-2xl border border-zinc-800 bg-zinc-900 p-5 lg:p-6">
        <p className="text-xs font-bold uppercase tracking-widest text-zinc-500">{t("shared.per", { serving: version.servingDescription })}</p>
        <p className="mt-2 font-display text-5xl font-extrabold tabular">{formatNumber(Number(version.calories), 0, locale)} <span className="text-sm font-medium text-zinc-400">{dict.common.kcal}</span></p>
        <div className="mt-5 grid grid-cols-3 gap-2 text-center">
          {[[dict.scanDetail.protein, version.proteinGrams], [dict.scanDetail.carbs, version.carbsGrams], [dict.scanDetail.fats, version.fatsGrams]].map(([label, value]) => <div key={String(label)} className="rounded-xl bg-zinc-800 p-3"><p className="font-display text-lg font-bold tabular">{formatNumber(value === null ? null : Number(value), 1, locale)}{dict.common.grams}</p><p className="text-[10px] uppercase text-zinc-500">{String(label)}</p></div>)}
        </div>
      </div>
      <p className="mt-4 max-w-2xl text-xs leading-5 text-zinc-500">{t("shared.disclaimer", { date: formatDateTime(scan.scannedAt, "UTC", locale) })}</p>
    </article>
  );
}
