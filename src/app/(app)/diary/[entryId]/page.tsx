import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/require-user";
import { prisma } from "@/lib/db";
import { getEntryForUser, serializeLog } from "@/lib/diary/queries";
import { getScanForUser, serializeScan } from "@/lib/scans/queries";
import { toLocale } from "@/lib/i18n/config";
import { EntryDetail } from "./entry-detail";

export const dynamic = "force-dynamic";

export default async function DiaryEntryPage({ params }: { params: Promise<{ entryId: string }> }) {
  const user = await requireUser();
  const entry = await getEntryForUser((await params).entryId, user.id);
  if (!entry) notFound();
  // The entry owns the numbers; the scan only supplies provenance (photo, insight, ingredients).
  const [scan, allergens] = await Promise.all([
    entry.scanId ? getScanForUser(entry.scanId, user.id) : Promise.resolve(null),
    prisma.userAllergy.findMany({ where: { userId: user.id }, include: { allergy: true } }),
  ]);
  return <EntryDetail
    entry={serializeLog(entry)}
    scan={scan ? serializeScan(scan, allergens.map((a) => a.allergy.key)) : null}
    timezone={user.timezone}
    locale={toLocale(user.locale)}
  />;
}
