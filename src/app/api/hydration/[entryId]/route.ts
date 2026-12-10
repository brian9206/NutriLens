import { prisma } from "@/lib/db";
import { requireApiUser } from "@/lib/auth/require-user";
import { ApiError, apiError } from "@/lib/api/response";

export async function DELETE(_request: Request, { params }: { params: Promise<{ entryId: string }> }) {
  try {
    const user = await requireApiUser();
    const result = await prisma.hydrationEntry.updateMany({ where: { id: (await params).entryId, userId: user.id, deletedAt: null }, data: { deletedAt: new Date() } });
    if (!result.count) throw new ApiError(404, "NOT_FOUND", "Water entry not found.");
    return new Response(null, { status: 204 });
  } catch (error) { return apiError(error); }
}
