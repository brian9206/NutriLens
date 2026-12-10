import { prisma } from "@/lib/db";
import { requireApiUser } from "@/lib/auth/require-user";
import { ApiError, apiError, json } from "@/lib/api/response";

export async function PUT(_request: Request, { params }: { params: Promise<{ scanId: string }> }) {
  try {
    const user = await requireApiUser();
    const { scanId } = await params;
    const scan = await prisma.scan.findFirst({ where: { id: scanId, userId: user.id } });
    if (!scan) throw new ApiError(404, "NOT_FOUND", "Scan not found.");
    await prisma.bookmark.upsert({ where: { userId_scanId: { userId: user.id, scanId } }, update: {}, create: { userId: user.id, scanId } });
    return json({ data: { bookmarked: true } });
  } catch (error) { return apiError(error); }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ scanId: string }> }) {
  try {
    const user = await requireApiUser();
    const { scanId } = await params;
    await prisma.bookmark.deleteMany({ where: { userId: user.id, scanId } });
    return json({ data: { bookmarked: false } });
  } catch (error) { return apiError(error); }
}
