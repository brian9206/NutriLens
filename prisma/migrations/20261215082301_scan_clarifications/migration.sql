-- AlterTable
ALTER TABLE "Scan" ADD COLUMN     "clarifications" TEXT[] DEFAULT ARRAY[]::TEXT[];
