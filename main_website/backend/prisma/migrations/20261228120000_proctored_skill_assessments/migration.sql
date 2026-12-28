-- Add proctored assessment tracking columns to TestAttempt
ALTER TABLE "TestAttempt"
  ADD COLUMN IF NOT EXISTS "rating" INTEGER,
  ADD COLUMN IF NOT EXISTS "correctAnswers" INTEGER,
  ADD COLUMN IF NOT EXISTS "totalQuestions" INTEGER,
  ADD COLUMN IF NOT EXISTS "trustScore" INTEGER,
  ADD COLUMN IF NOT EXISTS "externalAttemptId" TEXT,
  ADD COLUMN IF NOT EXISTS "launchId" TEXT,
  ADD COLUMN IF NOT EXISTS "source" TEXT NOT NULL DEFAULT 'internal';

CREATE UNIQUE INDEX IF NOT EXISTS "TestAttempt_externalAttemptId_key" ON "TestAttempt"("externalAttemptId");
CREATE INDEX IF NOT EXISTS "TestAttempt_launchId_idx" ON "TestAttempt"("launchId");

-- Track end-to-end launches from Skills & Tests to Proctor Assessment website
CREATE TABLE IF NOT EXISTS "ExternalAssessmentLaunch" (
  "id" TEXT NOT NULL DEFAULT (lpad(to_hex((floor(extract(epoch from clock_timestamp())))::bigint), 8, '0') || substr(md5(((random())::text || (clock_timestamp())::text)), 1, 16)),
  "userId" TEXT NOT NULL,
  "profileId" TEXT NOT NULL,
  "skillName" TEXT NOT NULL,
  "inviteCode" TEXT,
  "launchUrl" TEXT,
  "externalAttemptId" TEXT,
  "status" TEXT NOT NULL DEFAULT 'LAUNCHED',
  "scorePercent" INTEGER,
  "rating" INTEGER,
  "correctAnswers" INTEGER,
  "totalQuestions" INTEGER,
  "passed" BOOLEAN,
  "trustScore" INTEGER,
  "riskLevel" TEXT,
  "verdict" TEXT,
  "verdictLabel" TEXT,
  "topics" JSONB,
  "retakeAt" TIMESTAMPTZ(3),
  "startedAt" TIMESTAMPTZ(3),
  "completedAt" TIMESTAMPTZ(3),
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "ExternalAssessmentLaunch_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "ExternalAssessmentLaunch_externalAttemptId_key" ON "ExternalAssessmentLaunch"("externalAttemptId");
CREATE INDEX IF NOT EXISTS "ExternalAssessmentLaunch_userId_createdAt_idx" ON "ExternalAssessmentLaunch"("userId", "createdAt");
CREATE INDEX IF NOT EXISTS "ExternalAssessmentLaunch_profileId_skillName_idx" ON "ExternalAssessmentLaunch"("profileId", "skillName");
