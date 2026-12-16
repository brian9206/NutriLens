import { prisma } from "@/lib/db";
import { requireApiUser } from "@/lib/auth/require-user";
import { ApiError, apiError, json, readJson } from "@/lib/api/response";
import { foodLogUpdateSchema } from "@/lib/validations";
import { diaryLogInclude, serializeLog } from "@/lib/diary/queries";
import { applyEntryEdit } from "@/lib/diary/edit";

export async function PATCH(request: Request, { params }: { params: Promise<{ entryId: string }> }) {
  try {
    const user = await requireApiUser();
    const { entryId } = await params;
    const input = foodLogUpdateSchema.parse(await readJson(request));
    const current = await prisma.foodLogEntry.findFirst({ where: { id: entryId, userId: user.id, deletedAt: null } });
    if (!current) throw new ApiError(404, "NOT_FOUND", "Diary entry not found.");
    if (current.version !== input.version) throw new ApiError(409, "VERSION_CONFLICT", "This entry changed. Refresh and try again.");
    const num = (value: unknown) => (value === null ? null : Number(value));
    const next = applyEntryEdit({
      foodName: current.foodName, servingDescription: current.servingDescription, meal: current.meal,
      consumedAt: current.consumedAt, localDate: current.localDate, timezone: current.timezone,
      servingQuantity: num(current.servingQuantity), consumedGrams: num(current.consumedGrams),
      calories: num(current.calories), proteinGrams: num(current.proteinGrams), carbsGrams: num(current.carbsGrams),
      fatsGrams: num(current.fatsGrams), fiberGrams: num(current.fiberGrams), sugarGrams: num(current.sugarGrams),
      sodiumMg: num(current.sodiumMg),
    }, {
      foodName: input.foodName, servingDescription: input.servingDescription, meal: input.meal,
      consumedAt: input.consumedAt ? new Date(input.consumedAt) : undefined, timezone: input.timezone,
      servingQuantity: input.servingQuantity, consumedGrams: input.consumedGrams,
      calories: input.calories, proteinGrams: input.proteinGrams, carbsGrams: input.carbsGrams,
      fatsGrams: input.fatsGrams, fiberGrams: input.fiberGrams, sugarGrams: input.sugarGrams, sodiumMg: input.sodiumMg,
    });
    // The diary entry is the editable record; the scan version stays immutable. Editing here
    // changes what counts toward your day without rewriting what the scan reported.
    const updated = await prisma.foodLogEntry.updateMany({
      where: { id: entryId, userId: user.id, version: input.version, deletedAt: null },
      data: {
        foodName: next.foodName, servingDescription: next.servingDescription, meal: next.meal,
        consumedAt: next.consumedAt, localDate: next.localDate, timezone: next.timezone,
        servingQuantity: next.servingQuantity, consumedGrams: next.consumedGrams,
        calories: next.calories, proteinGrams: next.proteinGrams, carbsGrams: next.carbsGrams,
        fatsGrams: next.fatsGrams, fiberGrams: next.fiberGrams, sugarGrams: next.sugarGrams,
        sodiumMg: next.sodiumMg, version: { increment: 1 },
      },
    });
    if (!updated.count) throw new ApiError(409, "VERSION_CONFLICT", "This entry changed. Refresh and try again.");
    const row = await prisma.foodLogEntry.findFirst({ where: { id: entryId, userId: user.id }, include: diaryLogInclude });
    if (!row) throw new ApiError(404, "NOT_FOUND", "Diary entry not found.");
    return json({ data: serializeLog(row) });
  } catch (error) { return apiError(error); }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ entryId: string }> }) {
  try {
    const user = await requireApiUser();
    const { entryId } = await params;
    const result = await prisma.foodLogEntry.updateMany({ where: { id: entryId, userId: user.id, deletedAt: null }, data: { deletedAt: new Date() } });
    if (!result.count) throw new ApiError(404, "NOT_FOUND", "Diary entry not found.");
    return new Response(null, { status: 204 });
  } catch (error) { return apiError(error); }
}
