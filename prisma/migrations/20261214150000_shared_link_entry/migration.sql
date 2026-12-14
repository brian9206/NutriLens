-- A share link now pins the diary entry it was minted from instead of only the scan version, so a
-- visitor reads the owner's record (edits, meal, timezone) rather than a rebuilt snapshot.
-- Nullable: links created before this column existed keep working through their scanId.
ALTER TABLE "SharedLink" ADD COLUMN "entryId" TEXT;

-- Backfill the entry that existed when each old link was minted (the newest live entry of its scan).
UPDATE "SharedLink" AS s
SET "entryId" = e."id"
FROM (
    SELECT DISTINCT ON ("scanId") "scanId", "id"
    FROM "FoodLogEntry"
    WHERE "deletedAt" IS NULL
    ORDER BY "scanId", "createdAt" DESC
) AS e
WHERE e."scanId" = s."scanId";

CREATE INDEX "SharedLink_entryId_idx" ON "SharedLink"("entryId");

ALTER TABLE "SharedLink" ADD CONSTRAINT "SharedLink_entryId_fkey" FOREIGN KEY ("entryId") REFERENCES "FoodLogEntry"("id") ON DELETE CASCADE ON UPDATE CASCADE;
