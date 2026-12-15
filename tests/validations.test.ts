import { describe, expect, it } from "vitest";
import { scanClarifySchema, scanCreateSchema } from "@/lib/validations";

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
    expect(scanClarifySchema.safeParse({ clarification: "a".repeat(501) }).success).toBe(false);
    expect(scanClarifySchema.safeParse({ clarification: "a".repeat(500) }).success).toBe(true);
  });
});
