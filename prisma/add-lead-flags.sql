BEGIN;
SET LOCAL lock_timeout = '3s';
CREATE TABLE IF NOT EXISTS "LeadFlag" (
  id TEXT PRIMARY KEY,
  "leadId" INTEGER NOT NULL REFERENCES "Lead"(id) ON DELETE CASCADE ON UPDATE CASCADE,
  "openLeadId" INTEGER UNIQUE,
  "openedById" TEXT NOT NULL,
  "openedByName" TEXT NOT NULL,
  "openedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  remark TEXT NOT NULL CHECK (length(trim(remark)) BETWEEN 1 AND 1000),
  "closedById" TEXT,
  "closedByName" TEXT,
  "closedByRole" "Role",
  "closedAt" TIMESTAMP(3),
  resolution TEXT,
  CHECK (("closedAt" IS NULL AND "openLeadId" IS NOT NULL AND "openLeadId" = "leadId" AND resolution IS NULL)
      OR ("closedAt" IS NOT NULL AND "openLeadId" IS NULL AND "closedById" IS NOT NULL
        AND resolution IS NOT NULL AND length(trim(resolution)) BETWEEN 1 AND 1000))
);
CREATE INDEX IF NOT EXISTS "LeadFlag_leadId_openedAt_idx" ON "LeadFlag" ("leadId", "openedAt");
COMMIT;
