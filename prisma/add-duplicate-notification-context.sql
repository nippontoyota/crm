-- Additive context for repeat-enquiry notifications, including blocked enquiries with no new lead.
ALTER TABLE "LeadNotification" ALTER COLUMN "leadId" DROP NOT NULL;
ALTER TABLE "LeadNotification" ADD COLUMN IF NOT EXISTS "type" TEXT NOT NULL DEFAULT 'REPEAT_ENQUIRY';
ALTER TABLE "LeadNotification" ADD COLUMN IF NOT EXISTS "message" TEXT;
ALTER TABLE "LeadNotification" ADD COLUMN IF NOT EXISTS "enquiryDetail" TEXT;
ALTER TABLE "LeadNotification" ADD COLUMN IF NOT EXISTS "enquiryPhone" TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS "LeadNotification_recipientId_matchedLeadId_type_enquiryPhone_key"
  ON "LeadNotification" ("recipientId", "matchedLeadId", "type", "enquiryPhone");
