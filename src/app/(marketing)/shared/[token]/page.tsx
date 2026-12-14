import crypto from "node:crypto";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { formatDateTime } from "@/lib/utils";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { createTranslator } from "@/lib/i18n/t";
import { resolveLocale } from "@/lib/i18n/locale";
import { getScanForUser, serializeScan } from "@/lib/scans/queries";
import { buildSharedEntry, withoutOwnerAllergens } from "@/lib/scans/shared";
import { EntryDetailView } from "@/components/diary/entry-detail-view";

export const metadata = { title: "Shared nutrition", robots: { index: false, follow: false } };

/**
 * The public copy of one diary entry: the same view the owner sees, without the edit form, the
 * entry actions, the back arrow, or anything derived from the owner's allergies.
 */
export default async function SharedScanPage({ params }: { params: Promise<{ token: string }> }) {
  // A share link is opened by someone other than the owner, so the request locale
  // (Accept-Language / cookie) is the correct signal — never the owner's account locale.
  const locale = await resolveLocale();
  const dict = await getDictionary(locale);
  const t = createTranslator(locale, dict);
  const token = (await params).token;
  const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
  const share = await prisma.sharedLink.findFirst({ where: { tokenHash, revokedAt: null, expiresAt: { gt: new Date() } } });
  if (!share) notFound();
  // The link names who shared it, so the visitor knows whose record they are reading.
  const sharer = await prisma.user.findUnique({ where: { id: share.userId }, select: { name: true, image: true } });
  if (!sharer) notFound();
  // The link pins a version, so a later retry of the scan cannot change what it shows.
  const scan = await getScanForUser(share.scanId, share.userId, share.version);
  const version = scan?.versions[0];
  if (!scan || !version) notFound();
  // No allergen keys: the visitor must never learn which allergens the owner avoids.
  const serialized = serializeScan(scan);
  if (!serialized) notFound();
  const entry = buildSharedEntry({
    scanId: scan.id,
    scannedAt: scan.scannedAt,
    source: scan.source,
    scanStatus: scan.status,
    mediaId: scan.mediaId,
    version: {
      foodName: version.foodName,
      servingDescription: version.servingDescription,
      servingGrams: version.servingGrams === null ? null : Number(version.servingGrams),
      basis: version.basis,
      calories: version.calories === null ? null : Number(version.calories),
      proteinGrams: version.proteinGrams === null ? null : Number(version.proteinGrams),
      carbsGrams: version.carbsGrams === null ? null : Number(version.carbsGrams),
      fatsGrams: version.fatsGrams === null ? null : Number(version.fatsGrams),
      fiberGrams: version.fiberGrams === null ? null : Number(version.fiberGrams),
      sugarGrams: version.sugarGrams === null ? null : Number(version.sugarGrams),
      sodiumMg: version.sodiumMg === null ? null : Number(version.sodiumMg),
    },
  });
  return (
    <EntryDetailView
      entry={entry}
      scan={withoutOwnerAllergens(serialized)}
      timezone="UTC"
      locale={locale}
      mediaSrc={scan.mediaId ? `/api/shared/${encodeURIComponent(token)}/media` : null}
      showAllergens={false}
      owner={{ name: sharer.name ?? t("shared.ownerFallback"), image: sharer.image }}
      banner={
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-amber-400">{dict.shared.badge}</p>
      }
      footnote={t("shared.disclaimer", { date: formatDateTime(scan.scannedAt, "UTC", locale) })}
    />
  );
}

