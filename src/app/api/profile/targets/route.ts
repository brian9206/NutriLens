import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireApiUser } from "@/lib/auth/require-user";
import { ApiError, apiError, json, readJson } from "@/lib/api/response";
import { dateSchema } from "@/lib/validations";

const targetSchema = z.object({
  effectiveDate: dateSchema,
  calories: z.coerce.number().int().min(1).max(20000),
  proteinGrams: z.coerce.number().min(0).max(2000),
  carbsGrams: z.coerce.number().min(0).max(2000),
  fatsGrams: z.coerce.number().min(0).max(2000),
  hydrationMl: z.coerce.number().int().min(1).max(20000),
});

export async function POST(request: Request) {
  try {
    const user = await requireApiUser();
    const input = targetSchema.parse(await readJson(request));
    if (!user.profile) throw new ApiError(409, "PROFILE_REQUIRED", "Complete onboarding first.");
    const target = await prisma.nutritionTarget.create({ data: { ...input, userId: user.id, manualOverride: true, effectiveDate: new Date(`${input.effectiveDate}T00:00:00.000Z`), sourceProfileVersion: user.profile.version } });
    return json({ data: { id: target.id } }, { status: 201 });
  } catch (error) { return apiError(error); }
}
