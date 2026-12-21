-- Per-package referral wallet cap (2026-12-21)
-- Adds Package.walletLimitPaise (NULL = unlimited, 0 = wallet disabled, integer paise = cap).

ALTER TABLE "Package"
  ADD COLUMN IF NOT EXISTS "walletLimitPaise" INTEGER;
