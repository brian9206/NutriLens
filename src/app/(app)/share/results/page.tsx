import { AppHeader } from "@/components/navigation/app-header";
import { requireUser } from "@/lib/auth/require-user";
import { prisma } from "@/lib/db";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { toLocale } from "@/lib/i18n/config";
import { parseFailedCount, parseSharedScanIds } from "@/lib/share/share";
import { ShareResults } from "./share-results";

export const metadata = { title: "Shared meals" };
export const dynamic = "force-dynamic";

export default async function ShareResultsPage({
  searchParams,
}: {
  searchParams: Promise<{ ids?: string | string[]; failed?: string | string[] }>;
}) {
  const user = await requireUser();
  const params = await searchParams;
  const ids = parseSharedScanIds(params.ids);
  const failedCount = parseFailedCount(params.failed);
  const dict = await getDictionary(toLocale(user.locale));
  const scans = ids.length
    ? await prisma.scan.findMany({
        where: { id: { in: ids }, userId: user.id },
        select: { id: true, status: true, mediaId: true },
      })
    : [];
  const byId = new Map(scans.map((scan) => [scan.id, scan]));
  const initialScans = ids.flatMap((id) => {
    const scan = byId.get(id);
    return scan ? [{ id: scan.id, status: scan.status, mediaId: scan.mediaId }] : [];
  });
  return (
    <>
      <AppHeader name={user.name} image={user.image} />
      <div className="page-shell">
        <h1 className="font-display text-3xl font-extrabold tracking-tight">{dict.share.resultsTitle}</h1>
        <p className="mt-2 text-sm leading-6 text-zinc-400">{dict.share.resultsCopy}</p>
        <div className="mt-6">
          <ShareResults initialScans={initialScans} failedCount={failedCount} />
        </div>
      </div>
    </>
  );
}
