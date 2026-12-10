import { describe, expect, it } from "vitest";
import { autoLogAmount, buildAutoLogData, diaryMutationIdForScan, type ScanNutritionSnapshot } from "@/lib/diary/auto-log";

const base = { scanId: "scan1", userId: "user1", timezone: "Asia/Taipei", scannedAt: new Date("2026-12-10T04:30:00.000Z") };

function version(overrides: Partial<ScanNutritionSnapshot> = {}): ScanNutritionSnapshot {
  return {
    id: "version1", foodName: "Greek yogurt", servingDescription: "1 cup (200 g)", servingGrams: 200, basis: "PER_SERVING",
    calories: 150, proteinGrams: 15, carbsGrams: 8, fatsGrams: 4, fiberGrams: null, sugarGrams: null, sodiumMg: null,
    ...overrides,
  };
}

describe("scan auto-logging", () => {
  it("logs exactly one serving of a per-serving panel", () => {
    const data = buildAutoLogData({ ...base, version: version() });
    expect(data.servingQuantity).toBe(1);
    expect(data.consumedGrams).toBeNull();
    expect(data.calories).toBe(150);
    expect(data.foodName).toBe("Greek yogurt");
    expect(data.version ?? data.nutritionVersionId).toBeTruthy();
  });

  it("logs the package serving weight for a per-100 g panel", () => {
    const data = buildAutoLogData({ ...base, version: version({ basis: "PER_100G", servingGrams: 250, calories: 100 }) });
    expect(data.servingQuantity).toBeNull();
    expect(data.consumedGrams).toBe(250);
    // 100 kcal per 100 g eaten as 250 g.
    expect(data.calories).toBe(250);
  });

  it("treats a per-100 g panel without a serving weight as 100 g", () => {
    const data = buildAutoLogData({ ...base, version: version({ basis: "PER_100G", servingGrams: null, calories: 100 }) });
    expect(data.consumedGrams).toBe(100);
    expect(data.calories).toBe(100);
  });

  it("never turns an unreadable nutrient into zero", () => {
    const data = buildAutoLogData({ ...base, version: version({ fiberGrams: null, sugarGrams: null, sodiumMg: null }) });
    expect(data.fiberGrams).toBeNull();
    expect(data.sugarGrams).toBeNull();
    expect(data.sodiumMg).toBeNull();
  });

  it("derives the meal and the local date from the scan time in the account timezone", () => {
    const taipei = buildAutoLogData({ ...base, version: version() });
    // 04:30 UTC is 12:30 in Taipei.
    expect(taipei.meal).toBe("LUNCH");
    expect(new Date(taipei.localDate).toISOString()).toBe("2026-12-10T00:00:00.000Z");

    const losAngeles = buildAutoLogData({ ...base, timezone: "America/Los_Angeles", version: version() });
    // 04:30 UTC is 20:30 on the previous evening in Los Angeles, which the app buckets as a snack.
    expect(losAngeles.meal).toBe("SNACK");
    expect(new Date(losAngeles.localDate).toISOString()).toBe("2026-12-09T00:00:00.000Z");
  });

  it("uses a deterministic mutation id so a retried scan cannot duplicate the entry", () => {
    expect(diaryMutationIdForScan("scan1")).toBe("scan:scan1");
    expect(buildAutoLogData({ ...base, version: version() }).clientMutationId).toBe(buildAutoLogData({ ...base, version: version() }).clientMutationId);
  });

  it("describes the amount it assumes", () => {
    expect(autoLogAmount({ basis: "PER_SERVING", servingGrams: 200 })).toEqual({ servingQuantity: 1, consumedGrams: null });
    expect(autoLogAmount({ basis: "PER_100G", servingGrams: null })).toEqual({ servingQuantity: null, consumedGrams: 100 });
  });
});
