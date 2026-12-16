import { after } from "next/server";
import { prisma } from "@/lib/db";
import { requireApiUser } from "@/lib/auth/require-user";
import { ApiError, apiError, json } from "@/lib/api/response";
import { processScan } from "@/lib/scans/process";
import { canRetryScan } from "@/lib/scans/status";

export const maxDuration = 60;

export async function POST(_request: Request, { params }: { params: Promise<{ scanId: string }> }) {
  try {
    const user = await requireApiUser();
    const { scanId } = await params;
    const scan = await prisma.scan.findFirst({ where: { id: scanId, userId: user.id } });
    if (!scan) throw new ApiError(404, "NOT_FOUND", "Scan not found.");
    if (!canRetryScan(scan.status)) throw new ApiError(409, "NOT_RETRYABLE", "Only failed or cancelled scans can be retried.");
    const claimed = await prisma.scan.updateMany({
      where: { id: scan.id, status: scan.status, attempt: scan.attempt },
      data: { status: "PROCESSING", stage: "QUEUED", failureCode: null, attempt: { increment: 1 } },
    });
    if (!claimed.count) throw new ApiError(409, "NOT_RETRYABLE", "Only failed or cancelled scans can be retried.");
    after(() => processScan(scan.id, scan.attempt + 1));
    return json({ data: { id: scan.id, status: "PROCESSING" } }, { status: 202 });
  } catch (error) { return apiError(error); }
}
