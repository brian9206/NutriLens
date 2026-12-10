import { prisma } from "@/lib/db";
import { requireApiUser } from "@/lib/auth/require-user";
import { apiError } from "@/lib/api/response";

export const runtime = "nodejs";

export async function GET(request: Request, { params }: { params: Promise<{ mediaId: string }> }) {
  try {
    const user = await requireApiUser();
    const { mediaId } = await params;
    // Select only the payload: `findFirst` without a select would decode every column and hand the
    // caller the two blobs (and their metadata) even when only one of them is served.
    const media = await prisma.mediaAsset.findFirst({
      where: { id: mediaId, userId: user.id, status: "READY" },
      select: { mimeType: true, data: true, thumbnailData: true },
    });
    if (!media) return new Response("Not found", { status: 404 });
    const thumb = new URL(request.url).searchParams.get("thumb") === "1";
    const data = thumb && media.thumbnailData ? media.thumbnailData : media.data;
    return new Response(new Uint8Array(data), { headers: { "Content-Type": media.mimeType, "Cache-Control": "private, max-age=60", "X-Content-Type-Options": "nosniff" } });
  } catch (error) {
    return apiError(error);
  }
}
