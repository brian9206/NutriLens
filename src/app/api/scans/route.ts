import { after } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requireApiUser } from "@/lib/auth/require-user";
import { ApiError, apiError, json, readJson } from "@/lib/api/response";
import { scanCreateSchema } from "@/lib/validations";
import { processScan } from "@/lib/scans/process";
import { createImageScan } from "@/lib/scans/create";
import { scanInclude } from "@/lib/scans/queries";
import { fetchBarcodeProduct } from "@/lib/products/open-food-facts";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    const user = await requireApiUser();
    const input = scanCreateSchema.parse(await readJson(request));
    const existing = await prisma.scan.findUnique({ where: { userId_clientMutationId: { userId: user.id, clientMutationId: input.clientMutationId } }, include: scanInclude });
    if (existing) return json({ data: { id: existing.id, status: existing.status } });

    if (input.source === "IMAGE" && input.mediaId) {
      const scan = await createImageScan({ userId: user.id, mediaId: input.mediaId, clientMutationId: input.clientMutationId });
      if (scan.created) after(() => processScan(scan.id, scan.attempt));
      return json({ data: { id: scan.id, status: scan.status } }, { status: 202 });
    }
    if (input.mediaId) {
      const media = await prisma.mediaAsset.findFirst({ where: { id: input.mediaId, userId: user.id, status: "READY" } });
      if (!media) throw new ApiError(400, "INVALID_MEDIA", "Upload a valid image first.");
    }
    let productSnapshotId: string | undefined;
    if (input.source === "BARCODE" && input.barcode) {
      const product = await fetchBarcodeProduct(input.barcode);
      if (!product) throw new ApiError(404, "PRODUCT_NOT_FOUND", "This barcode is not available. Use a photo or text description instead.");
      const snapshot = await prisma.productSnapshot.create({
        data: { barcode: input.barcode, payload: product, expiresAt: new Date(Date.now() + 7 * 86400000) },
      });
      productSnapshotId = snapshot.id;
    }
    try {
      const scan = await prisma.scan.create({
        data: {
          userId: user.id, clientMutationId: input.clientMutationId, source: input.source, mediaId: input.mediaId,
          textInput: input.textInput,
          barcode: input.barcode, productSnapshotId, stage: "QUEUED",
        },
      });
      after(() => processScan(scan.id, scan.attempt));
      return json({ data: { id: scan.id, status: scan.status } }, { status: 202 });
    } catch (error) {
      // A concurrent replay with the same mutation id won the insert; return the existing scan.
      if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2002") throw error;
      const winner = await prisma.scan.findUnique({ where: { userId_clientMutationId: { userId: user.id, clientMutationId: input.clientMutationId } } });
      if (!winner) throw error;
      return json({ data: { id: winner.id, status: winner.status } });
    }
  } catch (error) {
    return apiError(error);
  }
}

export async function GET(request: Request) {
  try {
    const user = await requireApiUser();
    const { searchParams } = new URL(request.url);
    const limit = Math.min(50, Math.max(1, Number(searchParams.get("limit") || 20)));
    const cursor = searchParams.get("cursor");
    const search = searchParams.get("q")?.trim();
    const status = searchParams.get("status");
    const bookmarked = searchParams.get("bookmarked") === "true";
    const archived = searchParams.get("archived") === "true";
    const source = searchParams.get("source");
    const scans = await prisma.scan.findMany({
      where: {
        userId: user.id,
        ...(archived ? { archivedAt: { not: null } } : { archivedAt: null }),
        ...(status ? { status: status as never } : {}),
        ...(source ? { source: source as never } : {}),
        ...(bookmarked ? { bookmark: { isNot: null } } : {}),
        ...(search ? { versions: { some: { foodName: { contains: search, mode: "insensitive" } } } } : {}),
      },
      include: scanInclude,
      orderBy: [{ scannedAt: "desc" }, { id: "desc" }],
      take: limit + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    });
    const hasMore = scans.length > limit;
    return json({ data: scans.slice(0, limit).map((s) => ({ id: s.id, status: s.status, source: s.source, scannedAt: s.scannedAt, mediaId: s.mediaId, current: s.versions[0] ? { foodName: s.versions[0].foodName, calories: s.versions[0].calories === null ? null : Number(s.versions[0].calories), basis: s.versions[0].basis, rating: s.versions[0].rating } : null, bookmarked: Boolean(s.bookmark) })), nextCursor: hasMore ? scans[limit - 1].id : null });
  } catch (error) {
    return apiError(error);
  }
}
