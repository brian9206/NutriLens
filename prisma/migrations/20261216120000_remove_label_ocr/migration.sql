-- Label OCR scanning was removed. Existing label scans cannot be read any more, so their records
-- (and the diary entries the analysis wrote) are deleted before the enum values that name them.

-- Capture the photos before the scans that reference them disappear.
CREATE TEMP TABLE "_label_ocr_media" AS
SELECT DISTINCT "mediaId" AS id FROM "Scan" WHERE "source" = 'LABEL_OCR' AND "mediaId" IS NOT NULL;

-- FoodLogEntry.scanId is ON DELETE SET NULL, so these rows must be removed explicitly.
-- Their SharedLinks cascade (entryId -> FoodLogEntry ON DELETE CASCADE).
DELETE FROM "FoodLogEntry"
WHERE "scanId" IN (SELECT "id" FROM "Scan" WHERE "source" = 'LABEL_OCR');

-- Cascades: ScanNutritionVersion, ScanNarrative, Bookmark, SharedLink.
DELETE FROM "Scan" WHERE "source" = 'LABEL_OCR';

-- Safety net: a non-label scan carrying LABEL_OCR provenance would block the enum swap below.
UPDATE "ScanNutritionVersion" SET "provenance" = 'AI_ESTIMATE' WHERE "provenance" = 'LABEL_OCR';

-- Reclaim the photo bytes, but never a photo another scan still uses or a profile avatar
-- (Profile.avatarMediaId is a plain string with no relation, so no FK protects it).
DELETE FROM "MediaAsset" m
USING "_label_ocr_media" t
WHERE m."id" = t.id
  AND NOT EXISTS (SELECT 1 FROM "Scan" s WHERE s."mediaId" = m."id")
  AND NOT EXISTS (SELECT 1 FROM "Profile" p WHERE p."avatarMediaId" = m."id");

-- AlterEnum
-- PostgreSQL cannot drop a single enum value: recreate the type and swap the column over.
ALTER TABLE "Scan"
  DROP COLUMN "ocrText",
  DROP COLUMN "correctedOcrText",
  DROP COLUMN "ocrConfidence";

ALTER TYPE "ScanSource" RENAME TO "ScanSource_old";
CREATE TYPE "ScanSource" AS ENUM ('IMAGE', 'TEXT', 'BARCODE');
ALTER TABLE "Scan" ALTER COLUMN "source" TYPE "ScanSource" USING ("source"::text::"ScanSource");
DROP TYPE "ScanSource_old";

ALTER TYPE "NutritionProvenance" RENAME TO "NutritionProvenance_old";
CREATE TYPE "NutritionProvenance" AS ENUM ('FOOD_DATABASE', 'AI_ESTIMATE', 'USER_CORRECTION', 'MIXED');
ALTER TABLE "ScanNutritionVersion"
  ALTER COLUMN "provenance" TYPE "NutritionProvenance" USING ("provenance"::text::"NutritionProvenance");
DROP TYPE "NutritionProvenance_old";
