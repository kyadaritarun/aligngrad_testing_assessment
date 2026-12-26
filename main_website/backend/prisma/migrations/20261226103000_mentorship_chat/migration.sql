-- 1:1 Mentorship Chat messages between accepted Student and Mentor (2026-12-26)

CREATE TABLE IF NOT EXISTS "MentorshipMessage" (
  "id" TEXT NOT NULL DEFAULT (lpad(to_hex(floor(extract(epoch from clock_timestamp()))::bigint), 8, '0') || substr(md5(random()::text || clock_timestamp()::text), 1, 16)),
  "requestId" TEXT NOT NULL,
  "senderUserId" TEXT NOT NULL,
  "text" TEXT,
  "fileUrl" TEXT,
  "readAt" TIMESTAMPTZ(3),
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "MentorshipMessage_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "MentorshipMessage_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "MentorshipRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "MentorshipMessage_senderUserId_fkey" FOREIGN KEY ("senderUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "MentorshipMessage_requestId_createdAt_idx"
  ON "MentorshipMessage"("requestId", "createdAt");

CREATE INDEX IF NOT EXISTS "MentorshipMessage_requestId_readAt_idx"
  ON "MentorshipMessage"("requestId", "readAt");
