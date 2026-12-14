import crypto from "node:crypto";
import sharp from "sharp";
import { prisma } from "@/lib/db";

export const runtime = "nodejs";

/**
 * The photo behind a share link.
 *
 * `/api/media/[mediaId]` requires the owner's session, but a share link is opened by someone else,
 * so this route authorizes with the token itself: the link must still be live (not revoked, not
 * expired) and the picture must belong to the scan that link pinned.
 *
 * `?og=1` answers with a 1200×630 JPEG instead. Link previews are fetched by crawlers that often
 * cannot render WebP, and a fixed 1.91:1 frame keeps the card from being cropped arbitrarily.
 */
export async function GET(request: Request, { params }: { params: Promise<{ token: string }> }) {
  const tokenHash = crypto.createHash("sha256").update((await params).token).digest("hex");
  const share = await prisma.sharedLink.findFirst({
    where: { tokenHash, revokedAt: null, expiresAt: { gt: new Date() } },
    select: { scanId: true, userId: true },
  });
  if (!share) return new Response("Not found", { status: 404 });
  const scan = await prisma.scan.findFirst({
    where: { id: share.scanId, userId: share.userId },
    select: { mediaId: true },
  });
  if (!scan?.mediaId) return new Response("Not found", { status: 404 });
  // Only the payload is selected: the row's other columns would be decoded for nothing.
  const media = await prisma.mediaAsset.findFirst({
    where: { id: scan.mediaId, userId: share.userId, status: "READY" },
    select: { mimeType: true, data: true, thumbnailData: true },
  });
  if (!media) return new Response("Not found", { status: 404 });
  const query = new URL(request.url).searchParams;
  if (query.get("og") === "1") {
    const preview = await sharp(media.data)
      .resize({ width: 1200, height: 630, fit: "cover" })
      .jpeg({ quality: 82 })
      .toBuffer()
      .catch(() => null);
    if (!preview) return new Response("Not found", { status: 404 });
    return new Response(new Uint8Array(preview), {
      headers: {
        "Content-Type": "image/jpeg",
        "Cache-Control": "public, max-age=300",
        "X-Content-Type-Options": "nosniff",
      },
    });
  }
  const thumb = query.get("thumb") === "1";
  const data = thumb && media.thumbnailData ? media.thumbnailData : media.data;
  return new Response(new Uint8Array(data), {
    headers: {
      "Content-Type": media.mimeType,
      "Cache-Control": "private, max-age=60",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
