import { prisma } from "@/lib/db";
import { requireApiUser } from "@/lib/auth/require-user";
import { apiError, json, readJson } from "@/lib/api/response";
import { preferencesSchema } from "@/lib/validations";

export async function PUT(request: Request) {
  try {
    const user = await requireApiUser();
    const input = preferencesSchema.parse(await readJson(request));
    const preference = await prisma.$transaction(async (tx) => {
      const row = await tx.preference.upsert({ where: { userId: user.id }, update: input, create: { userId: user.id, ...input } });
      await tx.consent.create({ data: { userId: user.id, type: "OFFLINE_CACHE", granted: input.offlineCache, policyVersion: "2026-12-09" } });
      return row;
    });
    return json({ data: preference });
  } catch (error) { return apiError(error); }
}

export async function GET() {
  try {
    const user = await requireApiUser();
    return json({ data: user.preferences });
  } catch (error) { return apiError(error); }
}
