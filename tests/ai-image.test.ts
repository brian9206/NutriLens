import { describe, expect, it } from "vitest";
import sharp from "sharp";
import { prepareImageForModel } from "@/lib/ai/image";

async function solid(width: number, height: number, format: "jpeg" | "png" = "jpeg") {
  return sharp({ create: { width, height, channels: 3, background: { r: 24, g: 118, b: 63 } } })
    .toFormat(format, { quality: 90 })
    .toBuffer();
}

describe("model image payload", () => {
  it("downscales large photos to at most 1024px and shrinks them", async () => {
    const input = await solid(2048, 2048);
    const payload = await prepareImageForModel(input, "image/jpeg");
    expect(payload.mimeType).toBe("image/webp");
    const metadata = await sharp(Buffer.from(payload.data, "base64")).metadata();
    expect(Math.max(metadata.width ?? 0, metadata.height ?? 0)).toBeLessThanOrEqual(1024);
    expect(payload.data.length).toBeLessThan(input.toString("base64").length);
  });

  it("keeps already-small images untouched", async () => {
    const input = await solid(640, 480);
    const payload = await prepareImageForModel(input, "image/jpeg");
    expect(payload.mimeType).toBe("image/jpeg");
    const metadata = await sharp(Buffer.from(payload.data, "base64")).metadata();
    expect([metadata.width, metadata.height]).toEqual([640, 480]);
  });

  it("falls back to the original bytes when the buffer cannot be decoded", async () => {
    const junk = Buffer.from("not an image");
    const payload = await prepareImageForModel(junk, "image/webp");
    expect(Buffer.from(payload.data, "base64").equals(junk)).toBe(true);
    expect(payload.mimeType).toBe("image/webp");
  });
});
