-- Managed lead sources and sub-sources (Settings → Sources).
CREATE TABLE IF NOT EXISTS "Source" (
  "id"        TEXT PRIMARY KEY,
  "name"      TEXT NOT NULL,
  "isActive"  BOOLEAN NOT NULL DEFAULT TRUE,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS "Source_name_key" ON "Source" ("name");

CREATE TABLE IF NOT EXISTS "SubSource" (
  "id"        TEXT PRIMARY KEY,
  "name"      TEXT NOT NULL,
  "isActive"  BOOLEAN NOT NULL DEFAULT TRUE,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "sourceId"  TEXT NOT NULL REFERENCES "Source"("id") ON DELETE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "SubSource_sourceId_name_key" ON "SubSource" ("sourceId", "name");
CREATE INDEX IF NOT EXISTS "SubSource_sourceId_isActive_idx" ON "SubSource" ("sourceId", "isActive");
