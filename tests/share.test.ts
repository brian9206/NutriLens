import { describe, expect, it } from "vitest";
import {
  collectShareFiles,
  MAX_SHARE_FILES,
  parseFailedCount,
  parseSharedScanIds,
  shareResultsLocation,
} from "../src/lib/share/share";

function photo(name: string, size = 4) {
  return new File([new Uint8Array(size)], name, { type: "image/jpeg" });
}

describe("collectShareFiles", () => {
  it("collects shared photos and ignores empty or non-file fields", () => {
    const form = new FormData();
    form.append("text", "hello");
    form.append("photos", new File([], "empty.jpg", { type: "image/jpeg" }));
    form.append("photos", photo("a.jpg"));
    form.append("photos", photo("b.jpg"));
    const { files, extra } = collectShareFiles(form);
    expect(files.map((file) => file.name)).toEqual(["a.jpg", "b.jpg"]);
    expect(extra).toBe(0);
  });

  it("caps the batch and counts the excess", () => {
    const form = new FormData();
    for (let i = 0; i < MAX_SHARE_FILES + 2; i++) form.append("photos", photo(`${i}.jpg`));
    const { files, extra } = collectShareFiles(form);
    expect(files).toHaveLength(MAX_SHARE_FILES);
    expect(extra).toBe(2);
  });
});

describe("shareResultsLocation", () => {
  it("lists scan ids and only includes a non-zero failure count", () => {
    expect(shareResultsLocation(["a", "b"], 0)).toBe("/share/results?ids=a%2Cb");
    expect(shareResultsLocation(["a"], 2)).toBe("/share/results?ids=a&failed=2");
    expect(shareResultsLocation([], 3)).toBe("/share/results?failed=3");
    expect(shareResultsLocation([], 0)).toBe("/share/results");
  });
});

describe("parseSharedScanIds", () => {
  it("splits, trims, dedupes, and caps the ids", () => {
    expect(parseSharedScanIds("a, b ,a,,c")).toEqual(["a", "b", "c"]);
    expect(parseSharedScanIds(undefined)).toEqual([]);
    const many = Array.from({ length: MAX_SHARE_FILES + 3 }, (_, i) => `id${i}`).join(",");
    expect(parseSharedScanIds(many)).toHaveLength(MAX_SHARE_FILES);
  });
});

describe("parseFailedCount", () => {
  it("returns a positive integer or zero", () => {
    expect(parseFailedCount("2")).toBe(2);
    expect(parseFailedCount("0")).toBe(0);
    expect(parseFailedCount("-1")).toBe(0);
    expect(parseFailedCount("abc")).toBe(0);
    expect(parseFailedCount(undefined)).toBe(0);
  });
});
