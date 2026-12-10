import "server-only";
import type { Prisma, PrismaClient } from "@prisma/client";
import { prisma } from "@/lib/db";

type Tx = Prisma.TransactionClient | PrismaClient;

export async function effectiveTargetFor(userId: string, localDate: string, tx: Tx = prisma) {
  return tx.nutritionTarget.findFirst({
    where: { userId, effectiveDate: { lte: new Date(`${localDate}T00:00:00.000Z`) } },
    orderBy: [{ effectiveDate: "desc" }, { createdAt: "desc" }],
  });
}

export function serializeUser(user: NonNullable<Awaited<ReturnType<typeof getUserForSession>>>) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    image: user.image,
    timezone: user.timezone,
    onboardingCompleted: Boolean(user.onboardingCompletedAt),
    profile: user.profile ? {
      goal: user.profile.goal,
      diet: user.profile.diet,
      age: user.profile.age,
      weightKg: Number(user.profile.weightKg),
      heightCm: Number(user.profile.heightCm),
      activityLevel: user.profile.activityLevel,
      unitSystem: user.profile.unitSystem,
      version: user.profile.version,
    } : null,
    allergies: user.allergies.map((row) => row.allergy.key),
    preferences: user.preferences,
  };
}

export async function getUserForSession(id: string) {
  return prisma.user.findUnique({
    where: { id },
    include: { profile: true, preferences: true, allergies: { include: { allergy: true } } },
  });
}
