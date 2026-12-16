import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requireApiUser } from "@/lib/auth/require-user";
import { ApiError, apiError, json, readJson } from "@/lib/api/response";
import { foodLogCreateSchema, dateSchema } from "@/lib/validations";
import { localDateFor } from "@/lib/utils";
import { diaryLogInclude, getDashboard, getDiary, serializeLog } from "@/lib/diary/queries";
import { toLocale } from "@/lib/i18n/config";

const num = (value: unknown) => (value === null || value === undefined ? null : Number(value));

export async function GET(request: Request) {
  try {
    const user = await requireApiUser();
    const date = dateSchema.parse(new URL(request.url).searchParams.get("date") || localDateFor(new Date(), user.timezone));
    return json({ data: await getDiary(user.id, date, user.timezone) });
  } catch (error) { return apiError(error); }
}

export async function POST(request: Request) {
  try {
    const user = await requireApiUser();
    const input = foodLogCreateSchema.parse(await readJson(request));
    const existing = await prisma.foodLogEntry.findUnique({ where: { userId_clientMutationId: { userId: user.id, clientMutationId: input.clientMutationId } }, include: diaryLogInclude });
    if (existing) return json({ data: serializeLog(existing) });
    const consumedAt = new Date(input.consumedAt);
    if (Number.isNaN(consumedAt.valueOf())) throw new ApiError(400, "INVALID_TIME", "Consumed time is invalid.");
    const localDate = localDateFor(consumedAt, input.timezone);

    // Scan-backed entries are written by the analysis transaction itself
    // (src/lib/diary/auto-log.ts). Only two sources remain here: a manually typed entry, or a
    // copy of an existing entry ("log again").
    let snapshot;
    let scanId: string | null = null;
    let nutritionVersionId: string | null = null;
    let servingQuantity: number | null = input.servingQuantity ?? null;
    let consumedGrams: number | null = input.consumedGrams ?? null;
    if (input.duplicateOf) {
      const source = await prisma.foodLogEntry.findFirst({ where: { id: input.duplicateOf, userId: user.id, deletedAt: null } });
      if (!source) throw new ApiError(404, "NOT_FOUND", "The entry to copy was not found.");
      snapshot = {
        foodName: source.foodName, servingDescription: source.servingDescription,
        calories: num(source.calories), proteinGrams: num(source.proteinGrams), carbsGrams: num(source.carbsGrams),
        fatsGrams: num(source.fatsGrams), fiberGrams: num(source.fiberGrams), sugarGrams: num(source.sugarGrams),
        sodiumMg: num(source.sodiumMg),
      };
      // Keep the photo and analysis attached so the copy stays as informative as the original.
      scanId = source.scanId;
      nutritionVersionId = source.nutritionVersionId;
      servingQuantity = input.servingQuantity ?? num(source.servingQuantity);
      consumedGrams = input.consumedGrams ?? num(source.consumedGrams);
    } else {
      snapshot = { ...input.manual! };
      // A manual entry describes one serving; servings stay editable afterwards.
      servingQuantity = servingQuantity ?? 1;
    }
    try {
      const log = await prisma.foodLogEntry.create({
        data: {
          userId: user.id, clientMutationId: input.clientMutationId, scanId, nutritionVersionId, consumedAt,
          localDate: new Date(`${localDate}T00:00:00.000Z`), timezone: input.timezone, meal: input.meal,
          servingQuantity, consumedGrams,
          foodName: snapshot.foodName!, servingDescription: snapshot.servingDescription!,
          calories: snapshot.calories ?? null, proteinGrams: snapshot.proteinGrams ?? null, carbsGrams: snapshot.carbsGrams ?? null,
          fatsGrams: snapshot.fatsGrams ?? null, fiberGrams: snapshot.fiberGrams ?? null, sugarGrams: snapshot.sugarGrams ?? null,
          sodiumMg: snapshot.sodiumMg ?? null,
        },
        include: diaryLogInclude,
      });
      return json({ data: { ...serializeLog(log), dashboard: await getDashboard(user.id, user.timezone, toLocale(user.locale), localDate) } }, { status: 201 });
    } catch (error) {
      // A concurrent replay with the same mutation id won the insert; return the existing row.
      if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2002") throw error;
      const winner = await prisma.foodLogEntry.findUnique({ where: { userId_clientMutationId: { userId: user.id, clientMutationId: input.clientMutationId } }, include: diaryLogInclude });
      if (!winner) throw error;
      return json({ data: serializeLog(winner) });
    }
  } catch (error) { return apiError(error); }
}
