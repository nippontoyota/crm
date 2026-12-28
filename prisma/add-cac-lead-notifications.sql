CREATE TABLE IF NOT EXISTS "LeadNotification" (
  "id" TEXT NOT NULL,
  "recipientId" TEXT NOT NULL,
  "leadId" INTEGER NOT NULL,
  "matchedLeadId" INTEGER NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "LeadNotification_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "LeadNotification_recipientId_leadId_matchedLeadId_key"
  ON "LeadNotification" ("recipientId", "leadId", "matchedLeadId");
CREATE INDEX IF NOT EXISTS "LeadNotification_recipientId_createdAt_idx"
  ON "LeadNotification" ("recipientId", "createdAt");

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'LeadNotification_recipientId_fkey') THEN
    ALTER TABLE "LeadNotification" ADD CONSTRAINT "LeadNotification_recipientId_fkey"
      FOREIGN KEY ("recipientId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'LeadNotification_leadId_fkey') THEN
    ALTER TABLE "LeadNotification" ADD CONSTRAINT "LeadNotification_leadId_fkey"
      FOREIGN KEY ("leadId") REFERENCES "Lead"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'LeadNotification_matchedLeadId_fkey') THEN
    ALTER TABLE "LeadNotification" ADD CONSTRAINT "LeadNotification_matchedLeadId_fkey"
      FOREIGN KEY ("matchedLeadId") REFERENCES "Lead"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;
