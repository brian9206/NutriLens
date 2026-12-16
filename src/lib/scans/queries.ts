import "server-only";
import { prisma } from "@/lib/db";
import { matchAllergens } from "@/lib/nutrition/calculations";

export const scanInclude = {
  // `media` is deliberately not included: `MediaAsset` holds the image blob, and Prisma would load
  // it on every scan read. Callers that need the picture use `mediaId` → `/api/media/[mediaId]`.
  bookmark: true,
  versions: { orderBy: { version: "desc" as const }, take: 1 },
  narrative: true,
  // Newest first: `foodLogs[0]` is where the scan points a reader at once the analysis wrote it.
  foodLogs: { where: { deletedAt: null }, select: { id: true }, orderBy: { createdAt: "desc" as const } },
} as const;

export async function getScanForUser(id: string, userId: string, version?: number) {
  return prisma.scan.findFirst({
    where: { id, userId },
    include: {
      ...scanInclude,
      // A share link pins the version it was minted for: a later retry of the same scan must not
      // change what an already distributed link shows.
      ...(version === undefined ? {} : { versions: { where: { version }, orderBy: { version: "desc" as const }, take: 1 } }),
    },
  });
}

export function serializeScan(scan: Awaited<ReturnType<typeof getScanForUser>>, userAllergenKeys: string[] = []) {
  if (!scan) return null;
  const current = scan.versions[0] ?? null;
  const narrative = scan.narrative;
  const ingredients = (narrative?.ingredients as Array<{ text: string; localizedName?: string | null; plainName?: string | null; eNumber?: string | null; offAllergen?: string }> | undefined) ?? [];
  const alternatives = (narrative?.alternatives as Array<{ name: string; reason: string; servingDescription: string; calories: number | null; proteinGrams: number | null; carbsGrams: number | null; fatsGrams: number | null; sugarGrams: number | null; fiberGrams: number | null; sodiumMg: number | null; allergens?: string[] }> | undefined) ?? [];
  return {
    id: scan.id, source: scan.source, status: scan.status, stage: scan.stage, scannedAt: scan.scannedAt.toISOString(),
    mediaId: scan.mediaId, ocrText: scan.ocrText, correctedOcrText: scan.correctedOcrText,
    clarifications: scan.clarifications,
    ocrConfidence: scan.ocrConfidence === null ? null : Number(scan.ocrConfidence),
    textInput: scan.textInput, barcode: scan.barcode, failureCode: scan.failureCode, currentVersion: scan.currentVersion,
    // Historical AI scans have no display alias, so fall back to the model that was stored then.
    modelAlias: scan.modelAlias ?? scan.model,
    bookmarked: Boolean(scan.bookmark), archived: scan.archivedAt !== null, loggedCount: scan.foodLogs.length,
    // The diary entry this scan produced. It only exists after the analysis transaction commits,
    // which is exactly what the post-scan screen waits for before showing the food's detail page.
    entryId: scan.foodLogs[0]?.id ?? null,
    current: current ? {
      version: current.version, foodName: current.foodName, brand: current.brand, servingDescription: current.servingDescription,
      servingGrams: current.servingGrams === null ? null : Number(current.servingGrams), basis: current.basis,
      calories: current.calories === null ? null : Number(current.calories), proteinGrams: current.proteinGrams === null ? null : Number(current.proteinGrams),
      carbsGrams: current.carbsGrams === null ? null : Number(current.carbsGrams), fatsGrams: current.fatsGrams === null ? null : Number(current.fatsGrams),
      fiberGrams: current.fiberGrams === null ? null : Number(current.fiberGrams), sugarGrams: current.sugarGrams === null ? null : Number(current.sugarGrams),
      sodiumMg: current.sodiumMg === null ? null : Number(current.sodiumMg), rating: current.rating, isProcessed: current.isProcessed,
      provenance: current.provenance, confidence: current.confidence === null ? null : Number(current.confidence),
      fieldsNeedingReview: current.fieldsNeedingReview,
      micronutrients: current.micronutrients as Array<{ name: string; amount: number | null; unit: string; percentDailyValue?: number | null }>,
    } : null,
    narrative: narrative ? {
      summary: narrative.summary, healthInsight: narrative.healthInsight, tags: narrative.tags,
      ingredients, alternatives,
      allergenConflicts: matchAllergens(ingredients.map((i) => i.text), userAllergenKeys),
      allergenStatus: ingredients.length === 0 ? "UNKNOWN" : "CHECKED",
      disclaimerVersion: narrative.disclaimerVersion,
    } : null,
  };
}
