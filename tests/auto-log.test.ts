import { describe, expect, it } from "vitest";
import { autoLogAmount, buildAutoLogData, diaryMutationIdForScan, reconcileAutoLogAmount, type ScanNutritionSnapshot } from "@/lib/diary/auto-log";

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

  it("treats a zero serving weight as unknown", () => {
    const data = buildAutoLogData({ ...base, version: version({ basis: "PER_100G", servingGrams: 0, calories: 100 }) });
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

  it("keeps a scan in the previous meal when that entry is under an hour old", () => {
    const data = buildAutoLogData({
      ...base, version: version(),
      previous: { meal: "BREAKFAST", consumedAt: new Date("2026-12-10T04:10:00.000Z") },
    });
    // 04:10 UTC is 12:10 in Taipei: the clock says lunch, but the same sitting is still breakfast.
    expect(data.meal).toBe("BREAKFAST");
  });

  it("falls back to the clock bucket once the previous entry is over an hour old", () => {
    const data = buildAutoLogData({
      ...base, version: version(),
      previous: { meal: "BREAKFAST", consumedAt: new Date("2026-12-10T03:29:00.000Z") },
    });
    // 61 minutes apart.
    expect(data.meal).toBe("LUNCH");
  });

  it("treats exactly one hour as the same meal", () => {
    const data = buildAutoLogData({
      ...base, version: version(),
      previous: { meal: "BREAKFAST", consumedAt: new Date("2026-12-10T03:30:00.000Z") },
    });
    expect(data.meal).toBe("BREAKFAST");
  });

  it("ignores a previous entry that was logged after the scan", () => {
    const data = buildAutoLogData({
      ...base, version: version(),
      previous: { meal: "DINNER", consumedAt: new Date("2026-12-10T04:40:00.000Z") },
    });
    expect(data.meal).toBe("LUNCH");
  });

  it("carries the meal across local midnight", () => {
    // 15:50 UTC is 23:50 in Taipei (dinner); 16:20 UTC is 00:20 the next local day.
    const data = buildAutoLogData({
      ...base, scannedAt: new Date("2026-12-10T16:20:00.000Z"), version: version(),
      previous: { meal: "DINNER", consumedAt: new Date("2026-12-10T15:50:00.000Z") },
    });
    expect(data.meal).toBe("DINNER");
    expect(new Date(data.localDate).toISOString()).toBe("2026-12-11T00:00:00.000Z");
  });

  it("uses a deterministic mutation id so a retried scan cannot duplicate the entry", () => {
    expect(diaryMutationIdForScan("scan1")).toBe("scan:scan1");
    expect(buildAutoLogData({ ...base, version: version() }).clientMutationId).toBe(buildAutoLogData({ ...base, version: version() }).clientMutationId);
  });

  it("describes the amount it assumes", () => {
    expect(autoLogAmount({ basis: "PER_SERVING", servingGrams: 200 })).toEqual({ servingQuantity: 1, consumedGrams: null });
    expect(autoLogAmount({ basis: "PER_100G", servingGrams: null })).toEqual({ servingQuantity: null, consumedGrams: 100 });
    expect(autoLogAmount({ basis: "PER_100G", servingGrams: 0 })).toEqual({ servingQuantity: null, consumedGrams: 100 });
  });
});

describe("clarification amount reconciliation", () => {
  it("keeps the amount the user already set for a per-serving entry", () => {
    expect(reconcileAutoLogAmount(
      { servingQuantity: 2.5, consumedGrams: null },
      { basis: "PER_SERVING", servingGrams: 200 },
    )).toEqual({ servingQuantity: 2.5, consumedGrams: null });
  });

  it("keeps the grams the user already set for a per-100 g entry", () => {
    expect(reconcileAutoLogAmount(
      { servingQuantity: null, consumedGrams: 175 },
      { basis: "PER_100G", servingGrams: 250 },
    )).toEqual({ servingQuantity: null, consumedGrams: 175 });
  });

  it("falls back to the new version's amount when the basis changes", () => {
    // The entry was logged per serving; the re-estimate is a per-100 g panel.
    expect(reconcileAutoLogAmount(
      { servingQuantity: 1, consumedGrams: null },
      { basis: "PER_100G", servingGrams: 250 },
    )).toEqual({ servingQuantity: null, consumedGrams: 250 });

    expect(reconcileAutoLogAmount(
      { servingQuantity: null, consumedGrams: 175 },
      { basis: "PER_SERVING", servingGrams: 200 },
    )).toEqual({ servingQuantity: 1, consumedGrams: null });
  });

  it("ignores a zero or negative stored amount", () => {
    expect(reconcileAutoLogAmount(
      { servingQuantity: 0, consumedGrams: null },
      { basis: "PER_SERVING", servingGrams: 200 },
    )).toEqual({ servingQuantity: 1, consumedGrams: null });
    expect(reconcileAutoLogAmount(
      { servingQuantity: null, consumedGrams: -5 },
      { basis: "PER_100G", servingGrams: null },
    )).toEqual({ servingQuantity: null, consumedGrams: 100 });
  });
});
