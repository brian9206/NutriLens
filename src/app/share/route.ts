import { after } from "next/server";
import { getCurrentUser } from "@/lib/auth/require-user";
import { createMediaFromUpload } from "@/lib/media/create";
import { createImageScan } from "@/lib/scans/create";
import { processScan } from "@/lib/scans/process";
import { collectShareFiles, shareResultsLocation } from "@/lib/share/share";

export const runtime = "nodejs";
export const maxDuration = 60;

function seeOther(location: string) {
  return new Response(null, { status: 303, headers: { Location: location } });
}

/**
 * Web Share Target endpoint. The PWA manifest sends a multipart POST here when the user shares
 * photos from another app. Every photo is uploaded and queued as its own meal scan, then the
 * share-target navigation is redirected (303) to the batch results screen.
 */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user || user.deletionPendingAt) return seeOther("/");
  const form = await request.formData();
  const { files, extra } = collectShareFiles(form);
  // Text-only shares are not accepted: the share target is for meal photos.
  if (!files.length) return seeOther("/scanner");

  const ids: string[] = [];
  let failed = extra;
  for (const file of files) {
    try {
      const media = await createMediaFromUpload(user.id, file);
      const scan = await createImageScan({
        userId: user.id,
        mediaId: media.id,
        clientMutationId: crypto.randomUUID(),
      });
      if (scan.created) after(() => processScan(scan.id, scan.attempt));
      ids.push(scan.id);
    } catch {
      // One unsupported or unreadable photo must not abort the rest of the share.
      failed++;
    }
  }
  return seeOther(shareResultsLocation(ids, failed));
}

export async function GET() {
  return seeOther("/scanner");
}
