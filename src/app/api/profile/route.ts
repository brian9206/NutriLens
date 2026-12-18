import { prisma } from "@/lib/db";
import { requireApiUser } from "@/lib/auth/require-user";
import { ApiError, apiError, json, readJson } from "@/lib/api/response";
import { profileSchema } from "@/lib/validations";
import { getUserForSession, serializeUser } from "@/lib/db/profile";

export async function GET() {
  try {
    const user = await requireApiUser();
    const full = await getUserForSession(user.id);
    if (!full) throw new ApiError(404, "NOT_FOUND", "Profile not found.");
    return json({ data: serializeUser(full) });
  } catch (error) { return apiError(error); }
}

export async function PATCH(request: Request) {
  try {
    const user = await requireApiUser();
    const input = profileSchema.parse(await readJson(request));
    if (!user.profile || input.version !== user.profile.version) throw new ApiError(409, "VERSION_CONFLICT", "Profile changed. Refresh and try again.");
    await prisma.$transaction(async (tx) => {
      const updated = await tx.profile.updateMany({ where: { userId: user.id, version: input.version }, data: { goal: input.goal, diet: input.diet, age: input.age, ageCapturedAt: new Date(), weightKg: input.weightKg, heightCm: input.heightCm, bodyFatPct: input.bodyFatPct ?? null, activityLevel: input.activityLevel, version: { increment: 1 } } });
      if (!updated.count) throw new ApiError(409, "VERSION_CONFLICT", "Profile changed. Refresh and try again.");
      await tx.user.update({ where: { id: user.id }, data: { name: input.name, timezone: input.timezone } });
      await tx.userAllergy.deleteMany({ where: { userId: user.id } });
      if (input.allergyIds.length) await tx.userAllergy.createMany({ data: input.allergyIds.map((allergyId) => ({ userId: user.id, allergyId })), skipDuplicates: true });
    });
    return json({ data: { updated: true } });
  } catch (error) { return apiError(error); }
}
