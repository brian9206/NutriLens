import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/require-user";
import { prisma } from "@/lib/db";
import { localDateFor } from "@/lib/utils";
import { ScanProgress } from "./scan-progress";

export const metadata = { title: "Scan food" };
export const dynamic = "force-dynamic";

/**
 * Where a submitted scan lands, and where old `/scans/[scanId]` links still point.
 *
 * The diary entry is the record and the analysis writes it, so a finished scan is only a redirect
 * into `/diary/[entryId]`. Until that entry exists this route shows the analysis running, which
 * lets the scanner hand straight over to the food's detail page instead of the diary list.
 */
export default async function ScanPage({ params }: { params: Promise<{ scanId: string }> }) {
  const user = await requireUser();
  const { scanId } = await params;
  const scan = await prisma.scan.findFirst({
    where: { id: scanId, userId: user.id },
    select: {
      id: true, status: true, source: true, mediaId: true, scannedAt: true,
      foodLogs: { where: { deletedAt: null }, select: { id: true }, orderBy: { createdAt: "desc" }, take: 1 },
    },
  });
  if (!scan) redirect("/diary");
  const entry = scan.foodLogs[0];
  // Newest entry wins when the food was logged again from the same scan.
  if (entry) redirect(`/diary/${entry.id}`);
  // A completed scan always writes an entry, so this only happens once that food was deleted from
  // the diary. There is nothing left to show, so fall back to the day the scan belongs to.
  if (scan.status === "COMPLETED") redirect(`/diary?date=${localDateFor(scan.scannedAt, user.timezone)}`);
  return <div className="page-shell pt-0 lg:pt-8">
    <ScanProgress
      scanId={scan.id}
      initialStatus={scan.status}
      source={scan.source}
      mediaId={scan.mediaId}
      scannedAt={scan.scannedAt.toISOString()}
      timezone={user.timezone}
    />
  </div>;
}
