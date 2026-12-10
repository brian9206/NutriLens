import sharp from "sharp";

/**
 * Shrinks an image before it is sent to the model.
 *
 * The stored copy stays at up to 2048px so the scan detail screen looks crisp, but the model
 * only needs enough resolution to read a label or recognise a dish. 1024px cuts the payload
 * (and therefore the billed image tiles) by roughly 55-60% without hurting extraction quality.
 *
 * Failure is never fatal: if sharp cannot decode the buffer, the original bytes are sent
 * untouched rather than failing an otherwise valid scan.
 *
 * Deliberately not marked `server-only`: it is imported by `@/lib/ai/analyze`, which already
 * carries that guard, and the absence of the marker keeps this helper unit-testable.
 */
export async function prepareImageForModel(
  bytes: Buffer,
  mimeType = "image/webp",
): Promise<{ data: string; mimeType: string }> {
  try {
    const metadata = await sharp(bytes).metadata();
    const oversized = (metadata.width ?? 0) > 1024 || (metadata.height ?? 0) > 1024;
    if (!oversized) return { data: bytes.toString("base64"), mimeType };

    const resized = await sharp(bytes)
      .resize({ width: 1024, height: 1024, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer();
    // Guard against a pathological re-encode that somehow grows the payload.
    if (resized.length >= bytes.length) return { data: bytes.toString("base64"), mimeType };
    return { data: resized.toString("base64"), mimeType: "image/webp" };
  } catch {
    return { data: bytes.toString("base64"), mimeType };
  }
}
