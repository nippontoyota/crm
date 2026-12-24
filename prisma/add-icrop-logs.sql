BEGIN;
SET LOCAL lock_timeout = '3s';
CREATE TABLE IF NOT EXISTS "IcropLog" (
  id TEXT PRIMARY KEY,
  "leadId" INTEGER NOT NULL REFERENCES "Lead"(id) ON DELETE CASCADE ON UPDATE CASCADE,
  "requestedBy" TEXT,
  "activeLeadId" INTEGER UNIQUE,
  status TEXT NOT NULL DEFAULT 'QUEUED',
  "queuedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "startedAt" TIMESTAMP(3),
  "finishedAt" TIMESTAMP(3),
  reference TEXT,
  message TEXT
);
CREATE INDEX IF NOT EXISTS "IcropLog_leadId_queuedAt_idx" ON "IcropLog" ("leadId", "queuedAt");
CREATE INDEX IF NOT EXISTS "IcropLog_status_queuedAt_idx" ON "IcropLog" (status, "queuedAt");
INSERT INTO "IcropLog" (id, "leadId", "activeLeadId", status, "queuedAt", "finishedAt")
SELECT gen_random_uuid()::text, id, CASE WHEN "icropFilledAt" IS NULL THEN id END,
  CASE WHEN "icropFilledAt" IS NULL THEN 'QUEUED' ELSE 'FILLED' END,
  COALESCE("icropPushRequestedAt", "icropFilledAt"), "icropFilledAt"
FROM "Lead" l WHERE ("icropPushRequestedAt" IS NOT NULL OR "icropFilledAt" IS NOT NULL)
AND NOT EXISTS (SELECT 1 FROM "IcropLog" j WHERE j."leadId" = l.id);
COMMIT;
