import { describe, expect, it } from "vitest";
import { canCancelScan, canRetryScan, RETRYABLE_SCAN_STATUSES } from "@/lib/scans/status";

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
