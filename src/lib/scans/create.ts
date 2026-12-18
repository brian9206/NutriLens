import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { ApiError } from "@/lib/api/response";

export async function createImageScan(input: {
  userId: string;
  mediaId: string;
  clientMutationId: string;
}) {
  const media = await prisma.mediaAsset.findFirst({
    where: { id: input.mediaId, userId: input.userId, status: "READY" },
    select: { id: true },
  });
  if (!media) throw new ApiError(400, "INVALID_MEDIA", "Upload a valid image first.");
  try {
    const scan = await prisma.scan.create({
      data: {
        userId: input.userId,
        clientMutationId: input.clientMutationId,
        source: "IMAGE",
        mediaId: input.mediaId,
        stage: "QUEUED",
      },
      select: { id: true, status: true, attempt: true },
    });
    return { ...scan, created: true };
  } catch (error) {
    // A concurrent replay with the same mutation id won the insert; return the existing scan.
    if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2002") throw error;
    const winner = await prisma.scan.findUnique({
      where: { userId_clientMutationId: { userId: input.userId, clientMutationId: input.clientMutationId } },
      select: { id: true, status: true, attempt: true },
    });
    if (!winner) throw error;
    return { ...winner, created: false };
  }
}
