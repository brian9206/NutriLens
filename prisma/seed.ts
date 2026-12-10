import { PrismaClient } from "@prisma/client";
import { ALLERGENS } from "../src/lib/nutrition/calculations";

const prisma = new PrismaClient();

async function main() {
  for (const allergen of ALLERGENS) {
    await prisma.allergy.upsert({
      where: { key: allergen.key },
      update: { name: allergen.name, synonyms: allergen.synonyms },
      create: { key: allergen.key, name: allergen.name, synonyms: allergen.synonyms },
    });
  }
}

main().finally(() => prisma.$disconnect());
