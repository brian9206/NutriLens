import type { Prisma } from "@prisma/client";

export const activeLogFilter = {
  OR: [{ scanId: null }, { scan: { archivedAt: null } }],
} satisfies Prisma.FoodLogEntryWhereInput;

export const archivedLogFilter = {
  scan: { archivedAt: { not: null } },
} satisfies Prisma.FoodLogEntryWhereInput;
