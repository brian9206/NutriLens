import crypto from "node:crypto";
import { prisma } from "@/lib/db";
import { requireApiUser } from "@/lib/auth/require-user";
import { ApiError, apiError, json, readJson } from "@/lib/api/response";
import { shareCreateSchema } from "@/lib/validations";

export async function POST(request: Request, { params }: { params: Promise<{ scanId: string }> }) {
  try {
    const user = await requireApiUser();
    const { scanId } = await params;
    const input = shareCreateSchema.parse(await readJson(request));
    const scan = await prisma.scan.findFirst({ where: { id: scanId, userId: user.id } });
    if (!scan?.currentVersion) throw new ApiError(404, "NOT_FOUND", "Scan not found.");
    const token = crypto.randomBytes(32).toString("base64url");
    await prisma.sharedLink.create({
      data: { userId: user.id, scanId, version: scan.currentVersion, tokenHash: crypto.createHash("sha256").update(token).digest("hex"), expiresAt: new Date(Date.now() + input.expiresInHours * 3600000) },
    });
    return json({ data: { url: `/shared/${token}`, expiresInHours: input.expiresInHours } }, { status: 201 });
  } catch (error) { return apiError(error); }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ scanId: string }> }) {
  try {
    const user = await requireApiUser();
    const { scanId } = await params;
    await prisma.sharedLink.updateMany({ where: { userId: user.id, scanId, revokedAt: null }, data: { revokedAt: new Date() } });
    return json({ data: { revoked: true } });
  } catch (error) { return apiError(error); }
}
