import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireApiUser } from "@/lib/auth/require-user";
import { apiError, json, readJson } from "@/lib/api/response";

const schema = z.object({ endpoint: z.string().url(), keys: z.object({ p256dh: z.string().min(1), auth: z.string().min(1) }), platform: z.string().max(100).optional() });
export async function POST(request: Request) {
  try {
    const user = await requireApiUser();
    const input = schema.parse(await readJson(request));
    const sub = await prisma.pushSubscription.upsert({ where: { endpoint: input.endpoint }, update: { userId: user.id, p256dh: input.keys.p256dh, auth: input.keys.auth, revokedAt: null }, create: { userId: user.id, endpoint: input.endpoint, p256dh: input.keys.p256dh, auth: input.keys.auth, platform: input.platform } });
    await prisma.consent.create({ data: { userId: user.id, type: "PUSH_NOTIFICATIONS", granted: true, policyVersion: "2026-12-09" } });
    return json({ data: { id: sub.id } }, { status: 201 });
  } catch (error) { return apiError(error); }
}
export async function DELETE(request: Request) {
  try {
    const user = await requireApiUser();
    const endpoint = new URL(request.url).searchParams.get("endpoint");
    if (endpoint) await prisma.pushSubscription.updateMany({ where: { userId: user.id, endpoint }, data: { revokedAt: new Date() } });
    else await prisma.pushSubscription.updateMany({ where: { userId: user.id }, data: { revokedAt: new Date() } });
    return json({ data: { revoked: true } });
  } catch (error) { return apiError(error); }
}
