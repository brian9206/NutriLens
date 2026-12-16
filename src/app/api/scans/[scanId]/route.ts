import { prisma } from "@/lib/db";
import { requireApiUser } from "@/lib/auth/require-user";
import { ApiError, apiError, json } from "@/lib/api/response";
import { getScanForUser, serializeScan } from "@/lib/scans/queries";

export async function GET(_request: Request, { params }: { params: Promise<{ scanId: string }> }) {
  try {
    const user = await requireApiUser();
    const scan = await getScanForUser((await params).scanId, user.id);
    if (!scan) throw new ApiError(404, "NOT_FOUND", "Scan not found.");
    const allergens = await prisma.userAllergy.findMany({ where: { userId: user.id }, include: { allergy: true } });
    return json({ data: serializeScan(scan, allergens.map((a) => a.allergy.key)) });
  } catch (error) { return apiError(error); }
}

// Nutrition is edited on the diary entry (`PATCH /api/food-log/[entryId]`). The scan's versions
// stay immutable, so there is no scan-level correction endpoint any more.
export async function DELETE(_request: Request, { params }: { params: Promise<{ scanId: string }> }) {
  try {
    const user = await requireApiUser();
    const { scanId } = await params;
    const scan = await prisma.scan.findFirst({
      where: { id: scanId, userId: user.id },
      select: {
        id: true, mediaId: true, archivedAt: true,
        foodLogs: { where: { deletedAt: null }, select: { id: true }, take: 1 },
      },
    });
    if (!scan) throw new ApiError(404, "NOT_FOUND", "Scan not found.");
    if (scan.foodLogs.length && !scan.archivedAt) {
      throw new ApiError(409, "ARCHIVE_REQUIRED", "Archive this scan before deleting it.");
    }
    await prisma.$transaction(async (tx) => {
      await tx.foodLogEntry.updateMany({
        where: { scanId: scan.id, deletedAt: null },
        data: { deletedAt: new Date() },
      });
      await tx.scan.delete({ where: { id: scan.id } });
    });
    // The image bytes live in the media row, so deleting the row reclaims them; there is no
    // separate object store to clean up (and no way for the two to get out of sync).
    if (scan.mediaId) {
      await prisma.mediaAsset.delete({ where: { id: scan.mediaId } }).catch(() => undefined);
    }
    return new Response(null, { status: 204 });
  } catch (error) { return apiError(error); }
}
