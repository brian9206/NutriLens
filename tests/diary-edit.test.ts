import { describe, expect, it } from "vitest";
import { applyEntryEdit, amountRatio, NUTRIENT_FIELDS, type EntrySnapshot } from "@/lib/diary/edit";

function snapshot(overrides: Partial<EntrySnapshot> = {}): EntrySnapshot {
  return {
    foodName: "Greek yogurt", servingDescription: "1 cup", meal: "BREAKFAST",
    consumedAt: new Date("2026-12-10T08:00:00.000Z"), localDate: new Date("2026-12-10T00:00:00.000Z"),
    timezone: "UTC", servingQuantity: 1, consumedGrams: null,
    calories: 150, proteinGrams: 15, carbsGrams: 8, fatsGrams: 4, fiberGrams: null, sugarGrams: null, sodiumMg: null,
    ...overrides,
  };
}

describe("diary entry edits", () => {
  it("rescales every nutrient when only the amount changes", () => {
    const next = applyEntryEdit(snapshot(), { servingQuantity: 2 });
    expect(next.calories).toBe(300);
    expect(next.proteinGrams).toBe(30);
    expect(next.servingQuantity).toBe(2);
  });

  it("rescales gram-based entries by weight", () => {
    const next = applyEntryEdit(snapshot({ servingQuantity: null, consumedGrams: 250, calories: 250 }), { consumedGrams: 500 });
    expect(next.calories).toBe(500);
    expect(next.consumedGrams).toBe(500);
  });

  it("multiplies a per-100 g snapshot by exactly three", () => {
    const next = applyEntryEdit(snapshot({ servingQuantity: null, consumedGrams: 100, calories: 39, proteinGrams: 0.5 }), { consumedGrams: 300 });
    expect(next.calories).toBe(117);
    expect(next.proteinGrams).toBe(1.5);
  });

  it("treats a zero stored amount as unknown instead of a ratio", () => {
    // The edit form keeps its own last valid amount for this reason: 0 cannot anchor a ratio.
    expect(amountRatio(snapshot({ servingQuantity: null, consumedGrams: 0 }), { consumedGrams: 300 })).toBe(1);
  });

  it("uses explicitly supplied nutrients verbatim, after the client resolved the amount", () => {
    const next = applyEntryEdit(snapshot(), { servingQuantity: 2, calories: 320, proteinGrams: 22 });
    expect(next.calories).toBe(320);
    expect(next.proteinGrams).toBe(22);
    // Untouched nutrients still follow the amount change introduced by the client.
    expect(next.carbsGrams).toBe(8);
  });

  it("keeps unknown values unknown and lets the user clear a value", () => {
    const untouched = applyEntryEdit(snapshot(), { servingQuantity: 3 });
    expect(untouched.fiberGrams).toBeNull();
    const cleared = applyEntryEdit(snapshot(), { calories: null });
    expect(cleared.calories).toBeNull();
  });

  it("composes incremental amount changes the way the edit form does", () => {
    // The form rescales from the numbers it is currently showing, so repeated amount changes must
    // stay proportional instead of compounding from the original snapshot.
    const once = applyEntryEdit(snapshot(), { servingQuantity: 2 });
    expect(once.calories).toBe(300);
    const twice = applyEntryEdit(once, { servingQuantity: 3 });
    expect(twice.calories).toBe(450);
  });

  it("recomputes the local date when the time moves to another day", () => {
    const next = applyEntryEdit(snapshot(), { consumedAt: new Date("2026-12-11T08:00:00.000Z") });
    expect(next.localDate.toISOString()).toBe("2026-12-11T00:00:00.000Z");
  });

  it("leaves untouched fields alone", () => {
    const next = applyEntryEdit(snapshot(), { foodName: "Skyr" });
    for (const field of NUTRIENT_FIELDS) expect(next[field]).toBe(snapshot()[field]);
    expect(next.foodName).toBe("Skyr");
    expect(next.meal).toBe("BREAKFAST");
  });

  it("only derives a ratio from a real amount change", () => {
    expect(amountRatio(snapshot(), {})).toBe(1);
    expect(amountRatio(snapshot(), { servingQuantity: 1.5 })).toBe(1.5);
    expect(amountRatio(snapshot({ servingQuantity: null }), { servingQuantity: 2 })).toBe(1);
  });
});
