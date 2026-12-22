-- Mentor Role, Mentorship Requests & Notifications (2026-12-22)

ALTER TABLE "User"
  ADD COLUMN IF NOT EXISTS "pendingMentorProfile" JSONB;

CREATE TABLE IF NOT EXISTS "MentorProfile" (
  "id" TEXT NOT NULL DEFAULT (lpad(to_hex(floor(extract(epoch from clock_timestamp()))::bigint), 8, '0') || substr(md5(random()::text || clock_timestamp()::text), 1, 16)),
  "userId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "phone" TEXT,
  "location" TEXT,
  "headline" TEXT,
  "avatarUrl" TEXT,
  "profession" TEXT NOT NULL,
  "organization" TEXT,
  "experienceYears" INTEGER NOT NULL DEFAULT 0,
  "education" JSONB NOT NULL DEFAULT '[]',
  "mentorshipTopics" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "mentorshipBio" TEXT NOT NULL DEFAULT '',
  "sessionFormat" TEXT NOT NULL DEFAULT '1:1 Online',
  "targetAudience" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "certifications" JSONB NOT NULL DEFAULT '[]',
  "skills" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "languages" TEXT[] NOT NULL DEFAULT ARRAY['English']::TEXT[],
  "linkedinUrl" TEXT,
  "portfolioUrl" TEXT,
  "maxMentees" INTEGER NOT NULL DEFAULT 5,
  "acceptingRequests" BOOLEAN NOT NULL DEFAULT true,
  "verificationStatus" TEXT NOT NULL DEFAULT 'PENDING',
  "verificationNote" TEXT,
  "reviewedAt" TIMESTAMPTZ(3),
  "reviewedByAdmin" TEXT,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "MentorProfile_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "MentorProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "MentorProfile_userId_key" ON "MentorProfile"("userId");
CREATE INDEX IF NOT EXISTS "MentorProfile_verificationStatus_acceptingRequests_idx" ON "MentorProfile"("verificationStatus", "acceptingRequests");

CREATE TABLE IF NOT EXISTS "MentorshipRequest" (
  "id" TEXT NOT NULL DEFAULT (lpad(to_hex(floor(extract(epoch from clock_timestamp()))::bigint), 8, '0') || substr(md5(random()::text || clock_timestamp()::text), 1, 16)),
  "studentUserId" TEXT NOT NULL,
  "mentorUserId" TEXT NOT NULL,
  "topic" TEXT NOT NULL,
  "message" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'PENDING',
  "mentorResponseNote" TEXT,
  "respondedAt" TIMESTAMPTZ(3),
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "MentorshipRequest_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "MentorshipRequest_studentUserId_fkey" FOREIGN KEY ("studentUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "MentorshipRequest_mentorUserId_fkey" FOREIGN KEY ("mentorUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "MentorshipRequest_mentorUserId_status_createdAt_idx" ON "MentorshipRequest"("mentorUserId", "status", "createdAt");
CREATE INDEX IF NOT EXISTS "MentorshipRequest_studentUserId_status_createdAt_idx" ON "MentorshipRequest"("studentUserId", "status", "createdAt");

CREATE TABLE IF NOT EXISTS "Notification" (
  "id" TEXT NOT NULL DEFAULT (lpad(to_hex(floor(extract(epoch from clock_timestamp()))::bigint), 8, '0') || substr(md5(random()::text || clock_timestamp()::text), 1, 16)),
  "userId" TEXT NOT NULL,
  "type" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "body" TEXT NOT NULL,
  "metadata" JSONB NOT NULL DEFAULT '{}',
  "readAt" TIMESTAMPTZ(3),
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "Notification_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "Notification_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "Notification_userId_readAt_createdAt_idx" ON "Notification"("userId", "readAt", "createdAt");
