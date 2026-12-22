-- Server-side visitor attribution replacing localStorage (2026-12-21)

CREATE TABLE IF NOT EXISTS "VisitorAttribution" (
  "id" TEXT NOT NULL DEFAULT (lpad(to_hex(floor(extract(epoch from clock_timestamp()))::bigint), 8, '0') || substr(md5(random()::text || clock_timestamp()::text), 1, 16)),
  "visitorIdHash" TEXT NOT NULL,
  "affiliateCode" TEXT,
  "referralCode" TEXT,
  "expiresAt" TIMESTAMPTZ(3) NOT NULL,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "VisitorAttribution_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "VisitorAttribution_visitorIdHash_key" ON "VisitorAttribution"("visitorIdHash");
CREATE INDEX IF NOT EXISTS "VisitorAttribution_expiresAt_idx" ON "VisitorAttribution"("expiresAt");
