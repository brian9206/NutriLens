import { describe, expect, it } from "vitest";
import { canCancelScan, canClarifyScan, canRetryScan, RETRYABLE_SCAN_STATUSES } from "@/lib/scans/status";

describe("scan retry policy", () => {
  it("offers retry for failed and cancelled scans", () => {
    expect(RETRYABLE_SCAN_STATUSES).toEqual(["FAILED", "CANCELLED"]);
    expect(canRetryScan("FAILED")).toBe(true);
    expect(canRetryScan("CANCELLED")).toBe(true);
  });

  it("never offers retry for a scan that already produced a result", () => {
    expect(canRetryScan("COMPLETED")).toBe(false);
    expect(canRetryScan("NEEDS_REVIEW")).toBe(false);
    expect(canRetryScan("PROCESSING")).toBe(false);
    expect(canRetryScan("NOT_A_STATUS")).toBe(false);
  });

  it("only cancels work that is still in flight", () => {
    expect(canCancelScan("PROCESSING")).toBe(true);
    expect(canCancelScan("FAILED")).toBe(false);
    expect(canCancelScan("CANCELLED")).toBe(false);
    expect(canCancelScan("COMPLETED")).toBe(false);
  });
});

describe("scan clarify policy", () => {
  it("clarifies a completed AI estimate", () => {
    expect(canClarifyScan("COMPLETED", "AI_ESTIMATE")).toBe(true);
  });

  it("never clarifies work that is not finished", () => {
    expect(canClarifyScan("PROCESSING", "AI_ESTIMATE")).toBe(false);
    expect(canClarifyScan("FAILED", "AI_ESTIMATE")).toBe(false);
    expect(canClarifyScan("CANCELLED", "AI_ESTIMATE")).toBe(false);
  });

  it("lets a running re-analysis be retried, but never a first analysis", () => {
    expect(canClarifyScan("PROCESSING", "AI_ESTIMATE", 2)).toBe(true);
    expect(canClarifyScan("PROCESSING", "AI_ESTIMATE", 0)).toBe(false);
  });

  it("clarifies a completed Open Food Facts result as well", () => {
    expect(canClarifyScan("COMPLETED", "FOOD_DATABASE")).toBe(true);
  });

  it("keeps printed label results out of the model's reach", () => {
    expect(canClarifyScan("COMPLETED", "LABEL_OCR")).toBe(false);
    expect(canClarifyScan("COMPLETED", "USER_CORRECTION")).toBe(false);
    expect(canClarifyScan("COMPLETED", null)).toBe(false);
    expect(canClarifyScan("COMPLETED")).toBe(false);
  });
});
