-- Student free tier + configurable job & gig application limits (2026-12-17)
-- Adds Package.jobApplyLimit / gigApplyLimit (NULL = unlimited) and seeds STUDENT_FREE
-- (purchasable = false, amount = 0) so admins can edit Student free-tier limits cleanly.

ALTER TABLE "Package"
  ADD COLUMN IF NOT EXISTS "jobApplyLimit" INTEGER,
  ADD COLUMN IF NOT EXISTS "gigApplyLimit" INTEGER;

INSERT INTO "Package" (
  "code", "role", "label", "amount", "currency",
  "purchasable", "active", "premium",
  "jobCredits", "profileViews", "profileDownloads",
  "jobApplyLimit", "gigApplyLimit"
)
VALUES (
  'STUDENT_FREE', 'STUDENT', 'Free plan', 0, 'INR',
  false, true, false,
  NULL, NULL, NULL,
  NULL, NULL
)
ON CONFLICT ("code") DO NOTHING;
