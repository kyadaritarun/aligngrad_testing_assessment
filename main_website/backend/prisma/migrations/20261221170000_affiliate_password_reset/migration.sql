-- Affiliate password reset tokens and rate-limit columns (2026-12-21)

ALTER TABLE "Affiliate"
  ADD COLUMN IF NOT EXISTS "resetPasswordToken" TEXT,
  ADD COLUMN IF NOT EXISTS "resetPasswordExpires" TIMESTAMPTZ(3),
  ADD COLUMN IF NOT EXISTS "resetPasswordAttempts" INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "resetPasswordWindow" TIMESTAMPTZ(3);
