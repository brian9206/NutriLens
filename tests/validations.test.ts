import { describe, expect, it } from "vitest";
import { dateSchema, foodLogCreateSchema, scanClarifySchema, scanCreateSchema, timezoneSchema } from "@/lib/validations";
import { MAX_CLARIFICATIONS, MAX_CLARIFICATION_LENGTH, parseClarifications } from "@/lib/scans/clarify";

const uuid = "5419903c-7b17-4d67-bb2d-c89b1fdcc37c";
const cuid = "cmxgvqff40000iu8xgmz80jc5";
const imageScan = { clientMutationId: crypto.randomUUID(), source: "IMAGE" as const };

describe("scan creation validation", () => {
  it("accepts a media asset uploaded with a UUID id", () => {
    expect(scanCreateSchema.safeParse({ ...imageScan, mediaId: uuid }).success).toBe(true);
  });

  it("accepts a media asset stored with a Prisma cuid id", () => {
    expect(scanCreateSchema.safeParse({ ...imageScan, mediaId: cuid }).success).toBe(true);
  });

  it("requires media for an image scan", () => {
    const result = scanCreateSchema.safeParse(imageScan);
    expect(result.success).toBe(false);
    expect(result.error?.flatten().fieldErrors.mediaId).toContain("An image is required.");
  });

  it("rejects media ids that are not identifiers", () => {
    expect(scanCreateSchema.safeParse({ ...imageScan, mediaId: "not an id" }).success).toBe(false);
  });

  it("still requires text for a text scan", () => {
    expect(scanCreateSchema.safeParse({ clientMutationId: crypto.randomUUID(), source: "TEXT" }).success).toBe(false);
  });
});

describe("scan clarification validation", () => {
  it("accepts and trims a short note", () => {
    expect(scanClarifySchema.parse({ clarification: "  I didn't eat the bread  " }).clarification).toBe("I didn't eat the bread");
  });

  it("rejects empty notes", () => {
    expect(scanClarifySchema.safeParse({ clarification: "   " }).success).toBe(false);
  });

  it("caps the note so one prompt cannot grow without bound", () => {
    expect(scanClarifySchema.safeParse({ clarification: "a".repeat(MAX_CLARIFICATION_LENGTH + 1) }).success).toBe(false);
    expect(scanClarifySchema.safeParse({ clarification: "a".repeat(MAX_CLARIFICATION_LENGTH) }).success).toBe(true);
  });
});

describe("date and timezone validation", () => {
  it("accepts real dates", () => {
    expect(dateSchema.safeParse("2026-02-28").success).toBe(true);
  });

  it("rejects impossible calendar dates", () => {
    expect(dateSchema.safeParse("2026-02-31").success).toBe(false);
    expect(dateSchema.safeParse("2026-99-99").success).toBe(false);
  });

  it("accepts IANA timezones", () => {
    expect(timezoneSchema.safeParse("Asia/Taipei").success).toBe(true);
    expect(timezoneSchema.safeParse("UTC").success).toBe(true);
  });

  it("rejects timezones that would crash Intl.DateTimeFormat", () => {
    expect(timezoneSchema.safeParse("Foo/Bar").success).toBe(false);
  });
});

describe("manual entry validation", () => {
  const base = {
    clientMutationId: crypto.randomUUID(),
    consumedAt: "2026-01-01T12:00:00.000Z",
    timezone: "UTC",
    meal: "LUNCH" as const,
    manual: { foodName: "Rice", servingDescription: "1 bowl", calories: 200 },
  };

  it("accepts numeric nutrients", () => {
    expect(foodLogCreateSchema.safeParse(base).success).toBe(true);
  });

  it("does not coerce blank or null calories to zero", () => {
    expect(foodLogCreateSchema.safeParse({ ...base, manual: { ...base.manual, calories: "" } }).success).toBe(false);
    expect(foodLogCreateSchema.safeParse({ ...base, manual: { ...base.manual, calories: null } }).success).toBe(false);
  });
});

describe("clarification notes", () => {
  it("turns one line into one correction", () => {
    expect(parseClarifications("I didn't eat the bread\nOnly half the rice")).toEqual([
      "I didn't eat the bread",
      "Only half the rice",
    ]);
  });

  it("drops blank lines and padding left by the editable box", () => {
    expect(parseClarifications("\n  I didn't eat the bread  \n\n   \nOnly half the rice\n")).toEqual([
      "I didn't eat the bread",
      "Only half the rice",
    ]);
  });

  it("keeps the prompt bounded", () => {
    const many = Array.from({ length: MAX_CLARIFICATIONS + 5 }, (_, index) => `note ${index}`);
    expect(parseClarifications(many.join("\n"))).toHaveLength(MAX_CLARIFICATIONS);
  });
});
