-- Move media bytes from the local `storage/` directory into PostgreSQL.
--
-- The sanitised image and its thumbnail were previously files on the Next.js host, referenced by
-- `storageKey`/`thumbnailKey`. They now live in `data`/`thumbnailData` (`bytea`) on the row that
-- already holds the metadata, so one insert/delete fully owns an upload.
--
-- Rows created before this migration only have paths, and PostgreSQL cannot read files from the
-- application host, so they are removed instead of leaving READY rows whose bytes do not exist.
-- `Scan.mediaId` is ON DELETE SET NULL, so those analyses survive without their photo.

-- AlterTable
ALTER TABLE "MediaAsset" ADD COLUMN "data" BYTEA;
ALTER TABLE "MediaAsset" ADD COLUMN "thumbnailData" BYTEA;

DELETE FROM "MediaAsset" WHERE "data" IS NULL;

ALTER TABLE "MediaAsset" ALTER COLUMN "data" SET NOT NULL;

-- DropIndex
DROP INDEX IF EXISTS "MediaAsset_storageKey_key";

-- AlterTable
ALTER TABLE "MediaAsset" DROP COLUMN "storageKey";
ALTER TABLE "MediaAsset" DROP COLUMN "thumbnailKey";
