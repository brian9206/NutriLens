-- The notification preferences toggles were removed; there is no scheduler or send path.
ALTER TABLE "Preference" DROP COLUMN "hydrationReminders", DROP COLUMN "reminderTimes", DROP COLUMN "weeklySummary";
