import { prisma } from "@/lib/db";
import { requireApiUser } from "@/lib/auth/require-user";
import { ApiError, apiError, json } from "@/lib/api/response";

export async function POST(_request: Request, { params }: { params: Promise<{ scanId: string }> }) {
  try {
    const user = await requireApiUser();
    const { scanId } = await params;
    const scan = await prisma.scan.findFirst({
      where: { id: scanId, userId: user.id },
      select: {
        id: true,
        archivedAt: true,
        foodLogs: { where: { deletedAt: null }, select: { id: true }, take: 1 },
      },
    });
    if (!scan) throw new ApiError(404, "NOT_FOUND", "Scan not found.");
    if (!scan.foodLogs.length) {
      throw new ApiError(409, "NOT_ARCHIVABLE", "Only scans with a diary result can be archived.");
    }
    if (!scan.archivedAt) {
      await prisma.scan.update({ where: { id: scan.id }, data: { archivedAt: new Date() } });
    }
    return json({ data: { archived: true } });
  } catch (error) {
    return apiError(error);
  }
}
