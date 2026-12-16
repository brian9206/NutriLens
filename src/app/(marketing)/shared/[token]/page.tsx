import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { formatNumber } from "@/lib/utils";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { createTranslator } from "@/lib/i18n/t";
import { resolveLocale } from "@/lib/i18n/locale";
import { localizedHref } from "@/lib/i18n/config";
import { loadShare } from "@/lib/scans/share";
import { EntryDetailView } from "@/components/diary/entry-detail-view";

/**
 * Link previews: the crawler that builds an IM card has no session, so the image comes from the
 * token-gated media route and the description is the AI summary stored with the scan.
 */
export async function generateMetadata({ params }: { params: Promise<{ token: string }> }): Promise<Metadata> {
  const { token } = await params;
  const locale = await resolveLocale();
  const dict = await getDictionary(locale);
  const t = createTranslator(locale, dict);
  const data = await loadShare(token);
  // A dead or expired link renders a 404; its metadata must not describe the food any more.
  if (!data) return { title: dict.shared.badge, robots: { index: false, follow: false } };
  const { entry, summary } = data;
  const title = `${entry.foodName} · NutriLens`;
  const amount = `${formatNumber(entry.calories, 0, locale)} ${dict.common.kcal} / ${entry.servingDescription}`;
  const description = summary ?? t("shared.metaFallback", { food: entry.foodName, amount });
  const image = data.hasPhoto ? `/api/shared/${encodeURIComponent(token)}/media?og=1` : null;
  return {
    title: entry.foodName,
    description,
    robots: { index: false, follow: false },
    openGraph: {
      type: "article",
      title,
      description,
      siteName: "NutriLens",
      locale,
      ...(image ? { images: [{ url: image, width: 1200, height: 630, type: "image/jpeg", alt: entry.foodName }] } : {}),
    },
    twitter: {
      card: image ? "summary_large_image" : "summary",
      title,
      description,
      ...(image ? { images: [image] } : {}),
    },
  };
}

/**
 * The public copy of one diary entry: the same view the owner sees, without the edit form, the
 * entry actions, the back arrow, or anything derived from the owner's allergies.
 */
export default async function SharedScanPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const data = await loadShare(token);
  if (!data) notFound();
  // A share link is opened by someone other than the owner, so the request locale
  // (Accept-Language / cookie) is the correct signal — never the owner's account locale.
  const locale = await resolveLocale();
  const dict = await getDictionary(locale);
  const t = createTranslator(locale, dict);
  return (
    <EntryDetailView
      entry={data.entry}
      scan={data.scan}
      timezone={data.timezone}
      locale={locale}
      mediaSrc={data.hasPhoto ? `/api/shared/${encodeURIComponent(token)}/media` : null}
      showAllergens={false}
      owner={{ name: data.sharer.name ?? t("shared.ownerFallback"), image: data.sharer.image }}
      closeHref={localizedHref("/", locale)}
      banner={
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-amber-400">{dict.shared.badge}</p>
      }
      footnote={t("shared.disclaimer")}
    />
  );
}


