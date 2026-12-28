ALTER TABLE "User" ADD COLUMN "trialUsedAt" TIMESTAMP(3);
ALTER TABLE "Organization" ADD COLUMN "trialStartedAt" TIMESTAMP(3);
ALTER TABLE "Organization" ADD COLUMN "cancelAtPeriodEnd" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Organization" ALTER COLUMN "subscriptionStatus" SET DEFAULT 'ACTIVE';

UPDATE "Organization"
SET "planTier" = 'TEAM'
WHERE "planTier" = 'SCALE';

UPDATE "Organization"
SET "trialStartedAt" = "createdAt",
    "trialEndsAt" = "createdAt" + INTERVAL '7 days'
WHERE "subscriptionStatus" = 'TRIALING'
  AND "planTier" IN ('STARTER', 'GROWTH', 'TEAM')
  AND "trialEndsAt" IS NOT NULL;

UPDATE "User" AS u
SET "trialUsedAt" = o."trialStartedAt"
FROM "Membership" AS m
JOIN "Organization" AS o ON o."id" = m."organizationId"
WHERE m."userId" = u."id"
  AND o."trialStartedAt" IS NOT NULL
  AND u."trialUsedAt" IS NULL;
