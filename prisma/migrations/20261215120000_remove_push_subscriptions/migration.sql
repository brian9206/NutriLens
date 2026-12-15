-- Browser push is removed. Drop stored subscriptions and the consent value recorded when a
-- subscription was created; other consent types remain untouched.
DELETE FROM "Consent" WHERE "type" = 'PUSH_NOTIFICATIONS';

ALTER TYPE "ConsentType" RENAME TO "ConsentType_old";
CREATE TYPE "ConsentType" AS ENUM ('AI_PROCESSING', 'IMAGE_PROCESSING', 'PERSONALIZATION', 'OFFLINE_CACHE');
ALTER TABLE "Consent" ALTER COLUMN "type" TYPE "ConsentType" USING ("type"::text::"ConsentType");
DROP TYPE "ConsentType_old";

DROP TABLE "PushSubscription";
