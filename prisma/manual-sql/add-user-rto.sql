-- RTO handled by a Team Leader, captured when admin creates the account (free text).
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "rto" TEXT;
