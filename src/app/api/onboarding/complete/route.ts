import { prisma } from "@/lib/db";
import { requireApiUser } from "@/lib/auth/require-user";
import { apiError, json, readJson } from "@/lib/api/response";
import { onboardingSchema } from "@/lib/validations";
import { calorieMethodFor } from "@/lib/nutrition/calculations";
import { localDateFor } from "@/lib/utils";

export async function POST(request: Request) {
  try {
    const user = await requireApiUser();
    const input = onboardingSchema.parse(await readJson(request));
    const today = localDateFor(new Date(), input.timezone);
    const result = await prisma.$transaction(async (tx) => {
      const existing = await tx.nutritionTarget.findFirst({
        where: { userId: user.id },
        orderBy: [{ effectiveDate: "desc" }, { createdAt: "desc" }],
      });
      const profile = await tx.profile.upsert({
        where: { userId: user.id },
        update: {
          goal: input.goal,
          diet: input.diet,
          age: input.age,
          ageCapturedAt: new Date(),
          weightKg: input.weightKg,
          heightCm: input.heightCm,
          bodyFatPct: input.bodyFatPct ?? null,
          activityLevel: input.activityLevel,
          version: { increment: 1 },
        },
        create: {
          userId: user.id,
          goal: input.goal,
          diet: input.diet,
          age: input.age,
          weightKg: input.weightKg,
          heightCm: input.heightCm,
          bodyFatPct: input.bodyFatPct ?? null,
          activityLevel: input.activityLevel,
        },
      });
      const target = existing ?? await tx.nutritionTarget.create({
        data: {
          userId: user.id,
          effectiveDate: new Date(`${today}T00:00:00.000Z`),
          calories: input.calories,
          proteinGrams: input.proteinGrams,
          carbsGrams: input.carbsGrams,
          fatsGrams: input.fatsGrams,
          hydrationMl: input.hydrationMl,
          calorieMethod: calorieMethodFor(input.bodyFatPct),
          manualOverride: true,
          sourceProfileVersion: profile.version,
        },
      });
      await tx.userAllergy.deleteMany({ where: { userId: user.id } });
      if (input.allergyIds.length) {
        await tx.userAllergy.createMany({
          data: input.allergyIds.map((allergyId) => ({ userId: user.id, allergyId })),
          skipDuplicates: true,
        });
      }
      for (const type of ["AI_PROCESSING", "IMAGE_PROCESSING", "PERSONALIZATION", "OFFLINE_CACHE"] as const) {
        await tx.consent.create({
          data: {
            userId: user.id,
            type,
            granted: type === "OFFLINE_CACHE" ? input.offlineCache : true,
            policyVersion: "2026-12-09",
          },
        });
      }
      await tx.preference.upsert({
        where: { userId: user.id },
        update: { offlineCache: input.offlineCache },
        create: { userId: user.id, offlineCache: input.offlineCache },
      });
      await tx.user.update({
        where: { id: user.id },
        data: { name: input.name, timezone: input.timezone, onboardingCompletedAt: new Date() },
      });
      return { profile, target };
    });
    return json({ data: { profileVersion: result.profile.version, targetId: result.target.id } }, { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}
