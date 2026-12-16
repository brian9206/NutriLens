import { after } from "next/server";
import { prisma } from "@/lib/db";
import { requireApiUser } from "@/lib/auth/require-user";
import { ApiError, apiError, json, readJson } from "@/lib/api/response";
import { scanClarifySchema } from "@/lib/validations";
import { processScan } from "@/lib/scans/process";
import { canClarifyScan } from "@/lib/scans/status";
import { parseClarifications } from "@/lib/scans/clarify";

export const maxDuration = 60;

/**
 * Re-runs a completed AI analysis with a user correction ("I didn't eat the bread"). The scan is
 * claimed atomically so a double submit cannot start two analyses, and `after()` runs the job
 * once the 202 is on the wire — the same shape as the scan-create and retry routes. The submitted
 * lines replace the stored notes, matching the prefilled box the user edits.
 */
export async function POST(request: Request, { params }: { params: Promise<{ scanId: string }> }) {
  try {
    const user = await requireApiUser();
    const { scanId } = await params;
    const { clarification } = scanClarifySchema.parse(await readJson(request));
    const scan = await prisma.scan.findFirst({
      where: { id: scanId, userId: user.id },
      select: {
        id: true, status: true, attempt: true, currentVersion: true,
        versions: { orderBy: { version: "desc" }, take: 1, select: { provenance: true } },
      },
    });
    if (!scan) throw new ApiError(404, "NOT_FOUND", "Scan not found.");
    if (!canClarifyScan(scan.status, scan.versions[0]?.provenance, scan.currentVersion)) {
      throw new ApiError(409, "NOT_CLARIFIABLE", "This scan result can no longer be clarified.");
    }
    const claimed = await prisma.scan.updateMany({
      // Matching the status AND attempt read above also lets a stuck re-analysis be retried: the
      // stale job keeps the lower `attempt`, so its fenced writes become no-ops, and two concurrent
      // claims cannot both win.
      where: { id: scan.id, status: scan.status, attempt: scan.attempt },
      data: {
        status: "PROCESSING", stage: "QUEUED", failureCode: null, attempt: { increment: 1 },
        clarifications: parseClarifications(clarification),
      },
    });
    if (claimed.count === 0) throw new ApiError(409, "NOT_CLARIFIABLE", "This scan result can no longer be clarified.");
    // The claimed attempt is the one this request incremented to; re-reading it could pick up a
    // concurrent claim's attempt and run two jobs with the same fencing token.
    after(() => processScan(scan.id, scan.attempt + 1));
    return json({ data: { id: scan.id, status: "PROCESSING" } }, { status: 202 });
  } catch (error) {
    return apiError(error);
  }
}
