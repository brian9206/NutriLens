import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireApiUser } from "@/lib/auth/require-user";
import { ApiError, apiError, readJson } from "@/lib/api/response";

export async function DELETE(request: Request) {
  try {
    const user = await requireApiUser();
    const { confirmation } = z.object({ confirmation: z.literal("DELETE") }).parse(await readJson(request));
    if (confirmation !== "DELETE") throw new ApiError(400, "CONFIRMATION_REQUIRED", "Type DELETE to confirm.");
    await prisma.user.update({ where: { id: user.id }, data: { deletionPendingAt: new Date() } });
    // Media bytes are columns on `MediaAsset`, which cascades from `User` — one delete removes the
    // account and every stored image with it, leaving nothing behind on disk.
    await prisma.user.delete({ where: { id: user.id } });
    return new Response(null, { status: 204, headers: { "Set-Cookie": "authjs.session-token=; Max-Age=0; Path=/" } });
  } catch (error) { return apiError(error); }
}
