-- Account-level switch for water tracking. Defaults to true so every existing user keeps the
-- hydration surfaces they already see; turning it off only hides them, it never deletes rows.
ALTER TABLE "Preference" ADD COLUMN "waterTracking" BOOLEAN NOT NULL DEFAULT true;
