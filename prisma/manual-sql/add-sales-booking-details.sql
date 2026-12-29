CREATE TABLE IF NOT EXISTS "VariantColor" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "isActive" BOOLEAN NOT NULL DEFAULT TRUE,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "variantId" TEXT NOT NULL,
  CONSTRAINT "VariantColor_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "VariantColor_variantId_name_key"
  ON "VariantColor" ("variantId", "name");
CREATE INDEX IF NOT EXISTS "VariantColor_variantId_isActive_idx"
  ON "VariantColor" ("variantId", "isActive");

ALTER TABLE "Lead"
  ADD COLUMN IF NOT EXISTS "bookingCustomerName" TEXT,
  ADD COLUMN IF NOT EXISTS "bookingAadhaarPhone" TEXT,
  ADD COLUMN IF NOT EXISTS "bookingSecondPhone" TEXT,
  ADD COLUMN IF NOT EXISTS "bookingAddress" TEXT,
  ADD COLUMN IF NOT EXISTS "bookingAmount" DECIMAL(12,2),
  ADD COLUMN IF NOT EXISTS "bookingSecondVariantId" TEXT,
  ADD COLUMN IF NOT EXISTS "bookingColor1Id" TEXT,
  ADD COLUMN IF NOT EXISTS "bookingColor2Id" TEXT;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'VariantColor_variantId_fkey') THEN
    ALTER TABLE "VariantColor" ADD CONSTRAINT "VariantColor_variantId_fkey"
      FOREIGN KEY ("variantId") REFERENCES "Variant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Lead_bookingSecondVariantId_fkey') THEN
    ALTER TABLE "Lead" ADD CONSTRAINT "Lead_bookingSecondVariantId_fkey"
      FOREIGN KEY ("bookingSecondVariantId") REFERENCES "Variant"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Lead_bookingColor1Id_fkey') THEN
    ALTER TABLE "Lead" ADD CONSTRAINT "Lead_bookingColor1Id_fkey"
      FOREIGN KEY ("bookingColor1Id") REFERENCES "VariantColor"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Lead_bookingColor2Id_fkey') THEN
    ALTER TABLE "Lead" ADD CONSTRAINT "Lead_bookingColor2Id_fkey"
      FOREIGN KEY ("bookingColor2Id") REFERENCES "VariantColor"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;
