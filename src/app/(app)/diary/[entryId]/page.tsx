import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/require-user";
import { prisma } from "@/lib/db";
import { getEntryForUser, serializeLog } from "@/lib/diary/queries";
import { getScanForUser, serializeScan } from "@/lib/scans/queries";
import { toLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { EntryDetailView } from "@/components/diary/entry-detail-view";
import { NutritionEditForm } from "./nutrition-edit-form";
import { ClarifyScanForm } from "./clarify-scan-form";
import { EntryActions } from "./entry-actions";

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
  const locale = toLocale(user.locale);
  const dict = await getDictionary(locale);
  const log = serializeLog(entry);
  const scanDto = scan ? serializeScan(scan, allergens.map((a) => a.allergy.key)) : null;
  // The entry page is the owner's copy: it keeps the edit form, the entry actions and the
  // allergen matching, all of which the public share page must not have.
  return <EntryDetailView
    entry={log}
    scan={scanDto}
    timezone={user.timezone}
    locale={locale}
    backHref={log.archived ? "/diary/history?filter=archived" : "/diary"}
    note={log.archived ? undefined : dict.diary.editCountsNote}
    editor={log.archived ? undefined : <div className="flex flex-wrap items-center gap-2">
      <NutritionEditForm entry={log} />
      {scanDto && <ClarifyScanForm scan={scanDto} />}
    </div>}
    actions={<EntryActions entry={log} />}
    footnote={dict.scanDetail.aiInsightDisclaimer}
  />;
}

