-- Affiliate Program (2026-12-21)
-- Adds User.pendingAffiliateCode plus Affiliate, AffiliateAttribution,
-- AffiliateCommission, and AffiliateWithdrawal tables (all money in integer paise).

ALTER TABLE "User"
  ADD COLUMN IF NOT EXISTS "pendingAffiliateCode" TEXT;

CREATE TABLE IF NOT EXISTS "Affiliate" (
  "id" TEXT NOT NULL DEFAULT (lpad(to_hex(floor(extract(epoch from clock_timestamp()))::bigint), 8, '0') || substr(md5(random()::text || clock_timestamp()::text), 1, 16)),
  "name" TEXT NOT NULL,
  "email" TEXT NOT NULL,
  "passwordHash" TEXT NOT NULL,
  "phone" TEXT NOT NULL,
  "address" TEXT NOT NULL,
  "affiliateCode" TEXT,
  "status" TEXT NOT NULL DEFAULT 'PENDING',
  "rejectionReason" TEXT,
  "reviewedAt" TIMESTAMPTZ(3),
  "reviewedByAdmin" TEXT,
  "bankAccountHolder" TEXT NOT NULL,
  "bankAccountNumber" TEXT NOT NULL,
  "bankIfsc" TEXT NOT NULL,
  "bankName" TEXT NOT NULL,
  "upiId" TEXT,
  "panNumber" TEXT NOT NULL,
  "panDocKey" TEXT NOT NULL,
  "aadhaarLast4" TEXT,
  "aadhaarDocKey" TEXT NOT NULL,
  "otherDocs" JSONB NOT NULL DEFAULT '[]',
  "availableBalancePaise" INTEGER NOT NULL DEFAULT 0,
  "pendingWithdrawalPaise" INTEGER NOT NULL DEFAULT 0,
  "totalEarnedPaise" INTEGER NOT NULL DEFAULT 0,
  "totalWithdrawnPaise" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "Affiliate_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "Affiliate_email_key" ON "Affiliate"("email");
CREATE UNIQUE INDEX IF NOT EXISTS "Affiliate_affiliateCode_key" ON "Affiliate"("affiliateCode");
CREATE INDEX IF NOT EXISTS "Affiliate_status_createdAt_idx" ON "Affiliate"("status", "createdAt");

CREATE TABLE IF NOT EXISTS "AffiliateAttribution" (
  "id" TEXT NOT NULL DEFAULT (lpad(to_hex(floor(extract(epoch from clock_timestamp()))::bigint), 8, '0') || substr(md5(random()::text || clock_timestamp()::text), 1, 16)),
  "affiliateId" TEXT NOT NULL,
  "referredUserId" TEXT NOT NULL,
  "referredRole" TEXT NOT NULL,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "AffiliateAttribution_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "AffiliateAttribution_affiliateId_fkey" FOREIGN KEY ("affiliateId") REFERENCES "Affiliate"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "AffiliateAttribution_referredUserId_fkey" FOREIGN KEY ("referredUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "AffiliateAttribution_referredUserId_key" ON "AffiliateAttribution"("referredUserId");
CREATE INDEX IF NOT EXISTS "AffiliateAttribution_affiliateId_createdAt_idx" ON "AffiliateAttribution"("affiliateId", "createdAt");

CREATE TABLE IF NOT EXISTS "AffiliateCommission" (
  "id" TEXT NOT NULL DEFAULT (lpad(to_hex(floor(extract(epoch from clock_timestamp()))::bigint), 8, '0') || substr(md5(random()::text || clock_timestamp()::text), 1, 16)),
  "affiliateId" TEXT NOT NULL,
  "attributionId" TEXT NOT NULL,
  "referredUserId" TEXT NOT NULL,
  "paymentTransactionId" TEXT NOT NULL,
  "planType" TEXT NOT NULL,
  "planAmountPaise" INTEGER NOT NULL,
  "commissionPercent" INTEGER NOT NULL,
  "commissionPaise" INTEGER NOT NULL,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "AffiliateCommission_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "AffiliateCommission_affiliateId_fkey" FOREIGN KEY ("affiliateId") REFERENCES "Affiliate"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "AffiliateCommission_attributionId_fkey" FOREIGN KEY ("attributionId") REFERENCES "AffiliateAttribution"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "AffiliateCommission_paymentTransactionId_key" ON "AffiliateCommission"("paymentTransactionId");
CREATE INDEX IF NOT EXISTS "AffiliateCommission_affiliateId_createdAt_idx" ON "AffiliateCommission"("affiliateId", "createdAt");

CREATE TABLE IF NOT EXISTS "AffiliateWithdrawal" (
  "id" TEXT NOT NULL DEFAULT (lpad(to_hex(floor(extract(epoch from clock_timestamp()))::bigint), 8, '0') || substr(md5(random()::text || clock_timestamp()::text), 1, 16)),
  "affiliateId" TEXT NOT NULL,
  "amountPaise" INTEGER NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'PENDING',
  "bankSnapshot" JSONB NOT NULL,
  "utrReference" TEXT,
  "adminNote" TEXT,
  "requestedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "processedAt" TIMESTAMPTZ(3),

  CONSTRAINT "AffiliateWithdrawal_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "AffiliateWithdrawal_affiliateId_fkey" FOREIGN KEY ("affiliateId") REFERENCES "Affiliate"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "AffiliateWithdrawal_status_requestedAt_idx" ON "AffiliateWithdrawal"("status", "requestedAt");
CREATE INDEX IF NOT EXISTS "AffiliateWithdrawal_affiliateId_requestedAt_idx" ON "AffiliateWithdrawal"("affiliateId", "requestedAt");
