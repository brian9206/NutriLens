import { describe, expect, it } from "vitest";
import { buildSharedEntry, withoutOwnerAllergens, type SharedVersion } from "@/lib/scans/shared";
import { ALLERGEN_NOTE_PREFIX, allergenNote, nonAllergenReviewNotes } from "@/lib/nutrition/calculations";
import type { ScanDto } from "@/lib/scans/dto";

function version(overrides: Partial<SharedVersion> = {}): SharedVersion {
  return {
    foodName: "Greek yogurt",
    servingDescription: "1 cup (200 g)",
    servingGrams: 200,
    basis: "PER_SERVING",
    calories: 150,
    proteinGrams: 15,
    carbsGrams: 8,
    fatsGrams: 4,
    fiberGrams: null,
    sugarGrams: null,
    sodiumMg: null,
    ...overrides,
  };
}

const base = { scanId: "scan1", scannedAt: new Date("2026-12-10T04:30:00.000Z"), source: "IMAGE", scanStatus: "COMPLETED", mediaId: "media1" };

describe("shared entry snapshot", () => {
  it("shows exactly one serving of a per-serving panel", () => {
    const entry = buildSharedEntry({ ...base, version: version() });
    expect(entry.servingQuantity).toBe(1);
    expect(entry.consumedGrams).toBeNull();
    expect(entry.calories).toBe(150);
    expect(entry.foodName).toBe("Greek yogurt");
    expect(entry.scanId).toBe("scan1");
    expect(entry.mediaId).toBe("media1");
  });

  it("shows the package serving weight for a per-100 g panel", () => {
    const entry = buildSharedEntry({ ...base, version: version({ basis: "PER_100G", servingGrams: 250, calories: 100 }) });
    expect(entry.servingQuantity).toBeNull();
    expect(entry.consumedGrams).toBe(250);
    // 100 kcal per 100 g eaten as 250 g.
    expect(entry.calories).toBe(250);
    expect(entry.proteinGrams).toBe(37.5);
  });

  it("treats a per-100 g panel without a serving weight as 100 g", () => {
    const entry = buildSharedEntry({ ...base, version: version({ basis: "PER_100G", servingGrams: null, calories: 100 }) });
    expect(entry.consumedGrams).toBe(100);
    expect(entry.calories).toBe(100);
  });

  it("keeps an unreadable nutrient unavailable instead of zero", () => {
    const entry = buildSharedEntry({ ...base, version: version({ fiberGrams: null, sugarGrams: null, sodiumMg: null }) });
    expect(entry.fiberGrams).toBeNull();
    expect(entry.sugarGrams).toBeNull();
    expect(entry.sodiumMg).toBeNull();
  });

  it("rounds scaled values to the two decimals the diary stores", () => {
    const entry = buildSharedEntry({ ...base, version: version({ basis: "PER_100G", servingGrams: 33, calories: 333, proteinGrams: 3.33 }) });
    expect(entry.calories).toBe(109.89);
    expect(entry.proteinGrams).toBe(1.1);
  });

  it("buckets the meal in UTC and reports no edit history", () => {
    const morning = buildSharedEntry({ ...base, version: version() });
    expect(morning.consumedAt).toBe("2026-12-10T04:30:00.000Z");
    expect(morning.localDate).toBe("2026-12-10");
    expect(morning.meal).toBe("BREAKFAST");

    const evening = buildSharedEntry({ ...base, scannedAt: new Date("2026-12-10T21:15:00.000Z"), version: version() });
    expect(evening.meal).toBe("SNACK");
    expect(evening.version).toBe(1);
    expect(evening.edited).toBe(false);
    expect(evening.bookmarked).toBe(false);
  });
});

describe("shared scan allergens", () => {
  function scan(allergens: string[]): ScanDto {
    return {
      id: "scan1", source: "IMAGE", status: "COMPLETED", scannedAt: base.scannedAt.toISOString(), mediaId: null,
      failureCode: null, currentVersion: 1, current: null,
      narrative: {
        summary: "Yogurt", healthInsight: "Protein rich", tags: ["dairy"],
        ingredients: [{ text: "milk" }],
        alternatives: [{ name: "Soy yogurt", reason: "Dairy free", servingDescription: "1 cup", calories: 90, proteinGrams: 6, carbsGrams: 9, fatsGrams: 3, sugarGrams: 5, fiberGrams: 1, sodiumMg: 40, allergens }],
        allergenConflicts: allergens, allergenStatus: allergens.length ? "CHECKED" : "UNKNOWN",
      },
    };
  }

  it("drops the owner's matched allergens from the narrative", () => {
    const shared = withoutOwnerAllergens(scan(["milk"]));
    expect(shared.narrative?.allergenConflicts).toEqual([]);
    expect(shared.narrative?.allergenStatus).toBe("UNKNOWN");
    // Stored alternatives carry matches computed from the owner's list.
    expect(shared.narrative?.alternatives[0].allergens).toEqual([]);
    // The analysis itself is still there.
    expect(shared.narrative?.summary).toBe("Yogurt");
    expect(shared.narrative?.ingredients).toHaveLength(1);
  });

  it("leaves a scan without a narrative untouched", () => {
    const bare: ScanDto = { ...scan([]), narrative: null };
    expect(withoutOwnerAllergens(bare)).toBe(bare);
  });

  it("strips allergen review notes but keeps the rest", () => {
    const notes = [`${ALLERGEN_NOTE_PREFIX}milk`, "Some nutrients could not be read", allergenNote("peanuts")];
    expect(nonAllergenReviewNotes(notes)).toEqual(["Some nutrients could not be read"]);
  });
});
