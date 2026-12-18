import "server-only";
import sharp from "sharp";
import { prisma } from "@/lib/db";
import { ApiError } from "@/lib/api/response";
import { checksum, detectImageMime } from "@/lib/storage";

export async function createMediaFromUpload(userId: string, file: File) {
  if (!(file instanceof File)) throw new ApiError(400, "FILE_REQUIRED", "Choose an image.");
  if (file.size > 10 * 1024 * 1024) throw new ApiError(413, "FILE_TOO_LARGE", "Images must be 10 MB or smaller.");
  const input = Buffer.from(await file.arrayBuffer());
  const mime = detectImageMime(input);
  if (!mime) throw new ApiError(400, "UNSUPPORTED_IMAGE", "Use a JPEG, PNG, or WebP image.");
  const image = sharp(input, { failOn: "error" }).rotate();
  const metadata = await image.metadata();
  if (!metadata.width || !metadata.height || metadata.width > 4096 || metadata.height > 4096) {
    throw new ApiError(400, "INVALID_DIMENSIONS", "Images must be at most 4096 × 4096 pixels.");
  }
  const original = await image.resize({ width: 2048, height: 2048, fit: "inside", withoutEnlargement: true }).webp({ quality: 86 }).toBuffer();
  const thumb = await sharp(original).resize({ width: 480, height: 480, fit: "cover" }).webp({ quality: 76 }).toBuffer();
  // The bytes and the metadata are written in one insert, so a failed upload can never leave
  // an orphaned file behind (and a failed insert can never leave bytes with no owner).
  const media = await prisma.mediaAsset.create({
    data: {
      userId, mimeType: "image/webp", data: new Uint8Array(original), thumbnailData: new Uint8Array(thumb),
      bytes: original.length, checksum: checksum(original), width: metadata.width, height: metadata.height,
    },
    // `data`/`thumbnailData` are never needed by the caller; skipping them avoids shipping the
    // blob back out of PostgreSQL on every upload.
    select: { id: true },
  });
  return { id: media.id };
}
