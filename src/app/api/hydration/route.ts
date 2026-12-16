import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requireApiUser } from "@/lib/auth/require-user";
import { apiError, json, readJson } from "@/lib/api/response";
import { hydrationCreateSchema } from "@/lib/validations";
import { localDateFor } from "@/lib/utils";
import { serializeWater } from "@/lib/diary/queries";

export async function POST(request: Request) {
  try {
    const user = await requireApiUser();
    const input = hydrationCreateSchema.parse(await readJson(request));
    const existing = await prisma.hydrationEntry.findUnique({ where: { userId_clientMutationId: { userId: user.id, clientMutationId: input.clientMutationId } } });
    if (existing) return json({ data: serializeWater(existing) });
    const consumedAt = new Date(input.consumedAt);
    const localDate = localDateFor(consumedAt, input.timezone);
    try {
      const water = await prisma.hydrationEntry.create({ data: { userId: user.id, clientMutationId: input.clientMutationId, amountMl: input.amountMl, consumedAt, timezone: input.timezone, localDate: new Date(`${localDate}T00:00:00.000Z`) } });
      return json({ data: serializeWater(water) }, { status: 201 });
    } catch (error) {
      // A concurrent replay with the same mutation id won the insert; return the existing row.
      if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2002") throw error;
      const winner = await prisma.hydrationEntry.findUnique({ where: { userId_clientMutationId: { userId: user.id, clientMutationId: input.clientMutationId } } });
      if (!winner) throw error;
      return json({ data: serializeWater(winner) });
    }
  } catch (error) { return apiError(error); }
}
