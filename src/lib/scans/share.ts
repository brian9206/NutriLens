import "server-only";
import crypto from "node:crypto";
import { cache } from "react";
import { prisma } from "@/lib/db";
import { getScanForUser, serializeScan } from "@/lib/scans/queries";
import { buildSharedEntry, withoutOwnerAllergens } from "@/lib/scans/shared";

/**
 * Everything one share link resolves to, looked up once per request.
 *
 * The page and its `generateMetadata` read the same object through `cache()`, so the title, the
 * link-preview description and the numbers on screen cannot disagree, and a crawler fetching the
 * page does not pay for the same queries twice.
 */
export const loadShare = cache(async (token: string) => {
  const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
  const share = await prisma.sharedLink.findFirst({
    where: { tokenHash, revokedAt: null, expiresAt: { gt: new Date() } },
  });
  if (!share) return null;
  // The link names who shared it, so the visitor knows whose record they are reading.
  const sharer = await prisma.user.findUnique({
    where: { id: share.userId },
    select: { name: true, image: true },
  });
  if (!sharer) return null;
  // The link pins a version, so a later retry of the scan cannot change what it shows.
  const scan = await getScanForUser(share.scanId, share.userId, share.version);
  const version = scan?.versions[0];
  if (!scan || !version) return null;
  // No allergen keys: the visitor must never learn which allergens the owner avoids.
  const serialized = serializeScan(scan);
  if (!serialized) return null;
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
  return {
    entry,
    scan: withoutOwnerAllergens(serialized),
    sharer,
    scannedAt: scan.scannedAt,
    hasPhoto: Boolean(scan.mediaId),
    /** The AI summary, used as the link-preview description. */
    summary: serialized.narrative?.summary ?? null,
  };
});
