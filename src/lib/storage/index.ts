import "server-only";
import crypto from "node:crypto";

// Image bytes are persisted in the `MediaAsset` row itself (`data`/`thumbnailData` bytea columns),
// so this module only holds the pure helpers that validate and fingerprint an upload. There is no
// filesystem adapter any more: a completed upload exists exactly when its database row does.

/** SHA-256 hex digest of the stored bytes, recorded so duplicates can be spotted later. */
export function checksum(data: Buffer) {
  return crypto.createHash("sha256").update(data).digest("hex");
}

/** Identifies the upload from its magic numbers; the filename and declared MIME type are ignored. */
export function detectImageMime(data: Buffer): "image/jpeg" | "image/png" | "image/webp" | null {
  if (data.length >= 3 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff) return "image/jpeg";
  if (data.length >= 8 && data.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return "image/png";
  if (data.length >= 12 && data.subarray(0, 4).toString() === "RIFF" && data.subarray(8, 12).toString() === "WEBP") return "image/webp";
  return null;
}

