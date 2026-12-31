BEGIN;
SET LOCAL lock_timeout = '3s';
CREATE TABLE IF NOT EXISTS "IcropBatch" (
  id TEXT PRIMARY KEY,
  "requestedById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "IcropBatch_createdAt_idx" ON "IcropBatch" ("createdAt");
ALTER TABLE "IcropLog" ADD COLUMN IF NOT EXISTS "batchId" TEXT;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'IcropLog_batchId_fkey') THEN
    ALTER TABLE "IcropLog" ADD CONSTRAINT "IcropLog_batchId_fkey"
      FOREIGN KEY ("batchId") REFERENCES "IcropBatch" (id) ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;
CREATE INDEX IF NOT EXISTS "IcropLog_batchId_idx" ON "IcropLog" ("batchId");
COMMIT;
