import { prisma } from "@/lib/db";
import { requireApiUser } from "@/lib/auth/require-user";
import { ApiError, apiError, json } from "@/lib/api/response";

export async function POST(_request: Request, { params }: { params: Promise<{ scanId: string }> }) {
  try {
    const user = await requireApiUser();
    const { scanId } = await params;
    const scan = await prisma.scan.findFirst({
      where: { id: scanId, userId: user.id },
      select: { id: true },
    });
    if (!scan) throw new ApiError(404, "NOT_FOUND", "Scan not found.");
    await prisma.scan.update({ where: { id: scan.id }, data: { archivedAt: null } });
    return json({ data: { archived: false } });
  } catch (error) {
    return apiError(error);
  }
}
