import { prisma } from "@/lib/db";
import { requireApiUser } from "@/lib/auth/require-user";
import { ApiError, apiError, json } from "@/lib/api/response";

export async function POST(_request: Request, { params }: { params: Promise<{ scanId: string }> }) {
  try {
    const user = await requireApiUser();
    const { scanId } = await params;
    const result = await prisma.scan.updateMany({ where: { id: scanId, userId: user.id, status: "PROCESSING" }, data: { status: "CANCELLED", stage: "CANCELLED", failureCode: "CANCELLED" } });
    if (!result.count) throw new ApiError(409, "NOT_CANCELLABLE", "This scan is no longer processing.");
    return json({ data: { cancelled: true } });
  } catch (error) { return apiError(error); }
}
