-- AlterTable
ALTER TABLE "Scan" ADD COLUMN     "archivedAt" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "Scan_userId_archivedAt_idx" ON "Scan"("userId", "archivedAt");
