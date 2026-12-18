import { describe, expect, it } from "vitest";
import { overallNutriScore } from "@/lib/nutrition/nutri-score";

describe("overall nutri-score", () => {
  it("returns A+ when every rated entry is A+", () => {
    expect(overallNutriScore(["A+", "A+"])).toBe("A+");
  });

  it("rounds the average to the nearest grade across all six bands", () => {
    expect(overallNutriScore(["A+", "A"])).toBe("A");
    expect(overallNutriScore(["A", "B"])).toBe("B");
    expect(overallNutriScore(["B", "C"])).toBe("C");
    expect(overallNutriScore(["C", "D"])).toBe("D");
    expect(overallNutriScore(["D", "E"])).toBe("E");
    expect(overallNutriScore(["E", "E", "E"])).toBe("E");
  });

  it("keeps A+ when more than half the entries are A+", () => {
    expect(overallNutriScore(["A+", "A+", "A"])).toBe("A+");
  });

  it("normalizes case and whitespace", () => {
    expect(overallNutriScore([" a+ ", "a+", "b"])).toBe("A");
  });

  it("ignores null, empty, and unknown ratings", () => {
    expect(overallNutriScore([null, undefined, "", "Z", "B"])).toBe("B");
  });

  it("returns null when nothing is rated", () => {
    expect(overallNutriScore([])).toBeNull();
    expect(overallNutriScore([null, "", "unknown"])).toBeNull();
  });
});
