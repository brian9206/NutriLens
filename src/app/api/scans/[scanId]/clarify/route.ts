import { after } from "next/server";
import { prisma } from "@/lib/db";
import { requireApiUser } from "@/lib/auth/require-user";
import { ApiError, apiError, json, readJson } from "@/lib/api/response";
import { scanClarifySchema } from "@/lib/validations";
import { processScan } from "@/lib/scans/process";
import { canClarifyScan } from "@/lib/scans/status";

export const maxDuration = 60;

/** How many earlier notes one re-estimate carries; the prompt must stay bounded. */
const MAX_CLARIFICATIONS = 10;

/**
 * Re-runs a completed AI analysis with a user correction ("I didn't eat the bread"). The scan is
 * claimed atomically so a double submit cannot start two analyses, and `after()` runs the job
 * once the 202 is on the wire — the same shape as the scan-create and retry routes.
 */
export async function POST(request: Request, { params }: { params: Promise<{ scanId: string }> }) {
  try {
    const user = await requireApiUser();
    const { scanId } = await params;
    const { clarification } = scanClarifySchema.parse(await readJson(request));
    const scan = await prisma.scan.findFirst({
      where: { id: scanId, userId: user.id },
      select: {
        id: true, status: true, clarifications: true,
        versions: { orderBy: { version: "desc" }, take: 1, select: { provenance: true } },
      },
    });
    if (!scan) throw new ApiError(404, "NOT_FOUND", "Scan not found.");
    if (!canClarifyScan(scan.status, scan.versions[0]?.provenance)) {
      throw new ApiError(409, "NOT_CLARIFIABLE", "This scan result can no longer be clarified.");
    }
    const claimed = await prisma.scan.updateMany({
      where: { id: scan.id, status: "COMPLETED" },
      data: {
        status: "PROCESSING", stage: "QUEUED", failureCode: null, attempt: { increment: 1 },
        clarifications: [...scan.clarifications, clarification].slice(-MAX_CLARIFICATIONS),
      },
    });
    if (claimed.count === 0) throw new ApiError(409, "NOT_CLARIFIABLE", "This scan result can no longer be clarified.");
    const updated = await prisma.scan.findUniqueOrThrow({
      where: { id: scan.id },
      select: { id: true, attempt: true, status: true },
    });
    after(() => processScan(updated.id, updated.attempt));
    return json({ data: { id: updated.id, status: updated.status } }, { status: 202 });
  } catch (error) {
    return apiError(error);
  }
}
