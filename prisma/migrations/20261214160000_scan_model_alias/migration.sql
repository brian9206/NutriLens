-- The configured display name for the model that produced an AI analysis. Nullable because
-- label/barcode scans do not use a model and historical scans fall back to "model" on read.
ALTER TABLE "Scan" ADD COLUMN "modelAlias" TEXT;
