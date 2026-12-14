import "server-only";
import crypto from "node:crypto";
import { cache } from "react";
import { prisma } from "@/lib/db";
import { diaryLogInclude, serializeLog } from "@/lib/diary/queries";
import { getScanForUser, serializeScan } from "@/lib/scans/queries";
import { withoutOwnerAllergens } from "@/lib/scans/shared";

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
  // The diary entry owns the numbers, the meal and the time — edits included. The pinned scan
  // version only supplies the photo and the read-only analysis, so a later retry of the scan cannot
  // change what an already distributed link shows. Links minted before entry pinning resolve the
  // newest entry of their scan instead.
  const [entry, scan] = await Promise.all([
    prisma.foodLogEntry.findFirst({
      where: {
        userId: share.userId,
        deletedAt: null,
        ...(share.entryId ? { id: share.entryId } : { scanId: share.scanId }),
      },
      include: diaryLogInclude,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    }),
    getScanForUser(share.scanId, share.userId, share.version),
  ]);
  // A deleted diary entry ends the link: the owner's record is gone, so there is nothing to share.
  if (!entry) return null;
  // No allergen keys: the visitor must never learn which allergens the owner avoids.
  const serialized = scan ? serializeScan(scan) : null;
  return {
    entry: serializeLog(entry),
    /**
     * The entry's own timezone, so the meal badge and the shown time agree with what the owner
     * logged (the entry was bucketed into that zone when it was written).
     */
    timezone: entry.timezone,
    scan: serialized ? withoutOwnerAllergens(serialized) : null,
    sharer,
    hasPhoto: Boolean(scan?.mediaId),
    /** The AI summary, used as the link-preview description. */
    summary: serialized?.narrative?.summary ?? null,
  };
});
