import "server-only";
import { prisma } from "@/lib/db";
import { analyzeWithAI } from "@/lib/ai/analyze";
import { PROMPT_VERSION } from "@/lib/ai/prompt";
import { matchAllergens, allergenNote, scaleNutrients } from "@/lib/nutrition/calculations";
import { parseNutritionLabel, LABEL_PARSER_VERSION } from "@/lib/nutrition/label-parser";
import { buildAutoLogData, diaryMutationIdForScan, reconcileAutoLogAmount } from "@/lib/diary/auto-log";
import type { AiNutrition } from "@/lib/ai/schema";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { toLocale } from "@/lib/i18n/config";

function decimal(value: number | null | undefined) {
  return value === null || value === undefined ? null : value;
}

/** Prisma returns `Decimal` for numeric columns; the diary snapshot is stored as a number. */
function num(value: unknown) {
  return value === null || value === undefined ? null : Number(value);
}

export async function processScan(scanId: string, attempt: number) {
  const scan = await prisma.scan.findUnique({
    where: { id: scanId },
    include: {
      // The image bytes are a column on the media row and the vision call below needs them, so
      // `media: true` is intentional here — do not copy it into read paths that only need ids.
      media: true,
      productSnapshot: true,
      user: { include: { profile: true, allergies: { include: { allergy: true } }, targets: { orderBy: [{ effectiveDate: "desc" }, { createdAt: "desc" }], take: 1 } } },
    },
  });
  if (!scan || scan.status !== "PROCESSING" || scan.attempt !== attempt) return;
  // A clarification re-runs a completed analysis: the deterministic paths below would ignore it.
  const hasClarification = scan.clarifications.length > 0;
  // A failed re-analysis must not discard the version that is already logged.
  const isReanalysis = scan.currentVersion > 0;
  // Generated prose follows the account's language. Route Handlers cannot use
  // `next/root-params`, so the locale is resolved from the owning user row.
  const locale = toLocale(scan.user.locale);
  const dict = await getDictionary(locale);
  try {
    let result;
    if (!hasClarification && scan.source === "BARCODE" && scan.productSnapshot) {
      const p = scan.productSnapshot.payload as Record<string, unknown>;
      result = {
        foodName: String(p.foodName), brand: p.brand ? String(p.brand) : null, servingDescription: String(p.servingDescription),
        servingGrams: p.servingGrams as number | null, basis: p.basis as "PER_SERVING" | "PER_100G",
        calories: p.calories as number | null, proteinGrams: p.proteinGrams as number | null, carbsGrams: p.carbsGrams as number | null,
        fatsGrams: p.fatsGrams as number | null, fiberGrams: p.fiberGrams as number | null, sugarGrams: p.sugarGrams as number | null,
        sodiumMg: p.sodiumMg as number | null, rating: null, isProcessed: null, tags: ["Barcode product"],
        summary: dict.ai.barcodeSummary,
        healthInsight: dict.ai.barcodeInsight,
        ingredients: ((p.ingredients as string[]) || []).map((text) => ({ text, plainName: null, eNumber: null, confidence: null })),
        micronutrients: [], alternatives: [], confidence: null, offAllergens: (p.offAllergens as string[]) || [], provenance: "FOOD_DATABASE" as const,
      };
    } else {
      // A label photo already carries the printed panel as OCR text, so packaged products can be
      // resolved deterministically instead of paying for a vision request. Anything the rules
      // cannot read confidently falls through to the model below.
      const labelText = scan.correctedOcrText || scan.ocrText;
      const parsed =
        !hasClarification && scan.source === "LABEL_OCR" && labelText
          ? parseNutritionLabel(labelText, scan.ocrConfidence === null ? null : Number(scan.ocrConfidence))
          : null;
      if (parsed) {
        await prisma.scan.updateMany({ where: { id: scanId, attempt }, data: { stage: "ANALYZING", model: "label-parser", promptVersion: LABEL_PARSER_VERSION } });
        result = {
          ...parsed, brand: null, rating: null, isProcessed: null, tags: [dict.ai.labelTag],
          summary: dict.ai.labelSummary, healthInsight: dict.ai.labelInsight,
          ingredients: [] as AiNutrition["ingredients"],
          alternatives: [] as AiNutrition["alternatives"],
          offAllergens: [], provenance: "LABEL_OCR" as const,
        };
      } else {
        await prisma.scan.updateMany({ where: { id: scanId, attempt }, data: { stage: "ANALYZING", model: null, promptVersion: PROMPT_VERSION } });
        const aiResult = await analyzeWithAI({
          media: scan.media, text: scan.textInput, ocrText: scan.correctedOcrText || scan.ocrText, barcode: scan.barcode,
          clarifications: scan.clarifications,
          goal: scan.user.profile?.goal ?? "GENERAL_HEALTH", diet: scan.user.profile?.diet ?? "OMNIVORE",
          calorieTarget: scan.user.targets[0]?.calories, allergies: scan.user.allergies.map((a) => a.allergy.name),
          language: locale,
        });
        // Record the provider that actually answered, plus its display alias.
        await prisma.scan.updateMany({
          where: { id: scanId, attempt },
          data: { model: aiResult.provider.model, modelAlias: aiResult.provider.alias },
        });
        result = { ...aiResult.analysis, offAllergens: [], provenance: "AI_ESTIMATE" as const };
      }
    }

    const ingredients = result.ingredients.map((ingredient) => ({
      ...ingredient,
      eNumber: ingredient.eNumber || ingredient.text.match(/\bE\d{3,4}[a-z]?\b/i)?.[0]?.toUpperCase() || null,
    }));
    const userAllergenKeys = scan.user.allergies.map((a) => a.allergy.key);
    const allergens = matchAllergens(ingredients.map((i) => i.text), userAllergenKeys, result.offAllergens);
    const missing = [
      ...([result.calories, result.proteinGrams, result.carbsGrams, result.fatsGrams].some((v) => v === null) ? [dict.ai.missingNutrients] : []),
      // Label values are read from print rather than estimated, but they still deserve a glance.
      ...(result.provenance === "LABEL_OCR" ? ["Parsed from label OCR — verify against the package"] : []),
    ];

    await prisma.$transaction(async (tx) => {
      const current = await tx.scan.findFirst({ where: { id: scanId, attempt, status: "PROCESSING" } });
      if (!current) return;
      const versionNumber = current.currentVersion + 1;
      const version = await tx.scanNutritionVersion.create({
        data: {
          scanId, version: versionNumber, foodName: result.foodName, brand: result.brand || null,
          servingDescription: result.servingDescription, servingGrams: decimal(result.servingGrams), basis: result.basis,
          calories: decimal(result.calories), proteinGrams: decimal(result.proteinGrams), carbsGrams: decimal(result.carbsGrams),
          fatsGrams: decimal(result.fatsGrams), fiberGrams: decimal(result.fiberGrams), sugarGrams: decimal(result.sugarGrams),
          sodiumMg: decimal(result.sodiumMg), rating: result.rating, isProcessed: result.isProcessed, provenance: result.provenance,
          confidence: result.confidence ?? null, fieldsNeedingReview: [...missing, ...allergens.map(allergenNote)],
          micronutrients: result.micronutrients,
        },
      });
      const narrative = {
        nutritionVersionId: version.id, summary: result.summary, healthInsight: result.healthInsight,
        tags: result.tags, ingredients,
        alternatives: result.alternatives.map((alt) => ({ ...alt, allergens: matchAllergens(alt.ingredients, userAllergenKeys) })),
      };
      // A clarification re-runs an already completed scan, so its narrative row already exists.
      await tx.scanNarrative.upsert({ where: { scanId }, create: { scanId, ...narrative }, update: narrative });
      // Scanning is logging: this scan's diary entry is written in the same transaction as its
      // nutrition version, so a completed scan can never exist without an entry (and vice versa).
      // The entries committed so far also decide the meal: a dish scanned within the hour of the
      // previous entry joins that meal instead of being re-bucketed from the clock.
      const mutationId = diaryMutationIdForScan(scanId);
      const existingEntry = isReanalysis
        ? await tx.foodLogEntry.findFirst({
            where: { userId: current.userId, clientMutationId: mutationId, deletedAt: null },
            select: { id: true, servingQuantity: true, consumedGrams: true },
          })
        : null;
      if (existingEntry) {
        // A clarification explicitly asks for new numbers, so the entry follows the new version.
        // The amount already chosen is kept; meal, timestamp and date stay as logged.
        const amount = reconcileAutoLogAmount(
          { servingQuantity: num(existingEntry.servingQuantity), consumedGrams: num(existingEntry.consumedGrams) },
          { basis: version.basis, servingGrams: num(version.servingGrams) },
        );
        const scaled = scaleNutrients(
          {
            calories: num(version.calories), proteinGrams: num(version.proteinGrams), carbsGrams: num(version.carbsGrams),
            fatsGrams: num(version.fatsGrams), fiberGrams: num(version.fiberGrams), sugarGrams: num(version.sugarGrams),
            sodiumMg: num(version.sodiumMg),
          },
          version.basis, amount.servingQuantity ?? undefined, amount.consumedGrams ?? undefined,
        );
        await tx.foodLogEntry.update({
          where: { id: existingEntry.id },
          data: {
            nutritionVersionId: version.id, foodName: version.foodName, servingDescription: version.servingDescription,
            servingQuantity: amount.servingQuantity, consumedGrams: amount.consumedGrams,
            calories: scaled.calories ?? null, proteinGrams: scaled.proteinGrams ?? null, carbsGrams: scaled.carbsGrams ?? null,
            fatsGrams: scaled.fatsGrams ?? null, fiberGrams: scaled.fiberGrams ?? null, sugarGrams: scaled.sugarGrams ?? null,
            sodiumMg: scaled.sodiumMg ?? null,
            // Keep the version in step with the changed snapshot for optimistic concurrency.
            version: { increment: 1 },
          },
        });
      } else {
        const previous = await tx.foodLogEntry.findFirst({
          where: {
            userId: current.userId,
            deletedAt: null,
            consumedAt: { lte: current.scannedAt },
            // A retry may already have written this scan's own entry; it must not be its own predecessor.
            clientMutationId: { not: mutationId },
          },
          orderBy: { consumedAt: "desc" },
          select: { meal: true, consumedAt: true },
        });
        const diaryEntry = buildAutoLogData({
          scanId, userId: current.userId, scannedAt: current.scannedAt, timezone: scan.user.timezone, previous,
          version: {
            id: version.id, foodName: version.foodName, servingDescription: version.servingDescription,
            servingGrams: num(version.servingGrams), basis: version.basis,
            calories: num(version.calories), proteinGrams: num(version.proteinGrams), carbsGrams: num(version.carbsGrams),
            fatsGrams: num(version.fatsGrams), fiberGrams: num(version.fiberGrams), sugarGrams: num(version.sugarGrams),
            sodiumMg: num(version.sodiumMg),
          },
        });
        await tx.foodLogEntry.upsert({
          where: { userId_clientMutationId: { userId: current.userId, clientMutationId: mutationId } },
          create: diaryEntry,
          // A first analysis writes the entry, but an existing row (retry, or an entry the user has
          // since deleted) is left untouched here; only a clarification overwrites it above.
          update: {},
        });
      }
      // No review gate: a produced version is final and already logged. `missing`/allergen notes
      // stay on the version as "please verify" copy, they never block anything. Fenced by attempt
      // so a clarification retried while this job was mid-flight cannot be overwritten by it.
      await tx.scan.updateMany({
        where: { id: scanId, attempt, status: "PROCESSING" },
        data: { status: "COMPLETED", stage: "READY", currentVersion: versionNumber, failureCode: null },
      });
    });
  } catch (error) {
    console.error("Scan processing failed", scanId, error instanceof Error ? error.message : "unknown");
    await prisma.scan.updateMany({
      where: { id: scanId, attempt, status: "PROCESSING" },
      data: isReanalysis
        // The previous version is still logged and usable, so a failed clarification must not
        // turn the scan into a failure the user has to retry from scratch.
        ? { status: "COMPLETED", stage: "READY", failureCode: "REANALYSIS_FAILED" }
        : { status: "FAILED", stage: "FAILED", failureCode: "ANALYSIS_FAILED" },
    });
  }
}
