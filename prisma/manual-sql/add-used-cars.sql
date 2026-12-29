-- USED_CARS role (CAC can hand a trade-in lead to the Used Cars queue, a single user that spans all branches).
ALTER TYPE "Role" ADD VALUE IF NOT EXISTS 'USED_CARS';

-- Flag on Lead identifying rows the CAC pushed to the Used Cars queue.
ALTER TABLE "Lead" ADD COLUMN IF NOT EXISTS "isUsedCar" BOOLEAN NOT NULL DEFAULT FALSE;
CREATE INDEX IF NOT EXISTS "Lead_isUsedCar_idx" ON "Lead" ("isUsedCar");
