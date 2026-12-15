import { describe, expect, it } from "vitest";
import { withoutOwnerAllergens } from "@/lib/scans/shared";
import { ALLERGEN_NOTE_PREFIX, allergenNote, nonAllergenReviewNotes } from "@/lib/nutrition/calculations";
import type { ScanDto } from "@/lib/scans/dto";

describe("shared scan allergens", () => {
  function scan(allergens: string[]): ScanDto {
    return {
      id: "scan1", source: "IMAGE", status: "COMPLETED", scannedAt: "2026-12-10T04:30:00.000Z", mediaId: null,
      failureCode: null, currentVersion: 1, modelAlias: null, clarifications: [], current: null,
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
