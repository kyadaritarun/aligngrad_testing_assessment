-- Job shift timings (2026-12-23)
-- Adds optional Job.shiftTimings shown on job cards, details drawer, and student job views.

ALTER TABLE "Job"
  ADD COLUMN IF NOT EXISTS "shiftTimings" TEXT;
