# Design

## Context
See `src/lib/icrop-jobs.ts`, `/api/icrop/upload-batch`, `/api/icrop/next`, `/api/icrop/webhook` and `ICROP-API.md`.

## Goals / Non-Goals
- Goals: one batch per admin upload; SO-grouped claim payload; per-lead webhook results; atomic claim of all queued leads in a batch to one worker.
- Non-Goals: collecting `middleName`/`gender` in lead forms (not in schema today); changing the per-lead webhook contract.

## Decisions
1. **New `IcropBatch` table + `IcropLog.batchId` FK**
   - Batch has `id` (UUID string), `requestedById`, `createdAt`. Leads keep individual `IcropLog` rows (per-lead job id for webhook). Per-lead `jobId` in each lead object = `IcropLog.id`.
   - Alternative (pure tag column): rejected because batch status/exclusion/lookup is cleaner with a batch entity.
2. **Claim one whole batch atomically**
   - Lock one queued batch (`FOR UPDATE SKIP LOCKED`) that still has QUEUED non-expired logs, mark its queued logs `PROCESSING` (startedAt=now) and return `batchId` + related rows. Legacy non-batch logs remain claimable by legacy path or migrated into a batch on enqueue.
   - Fallback: if only legacy `batchId IS NULL` queued logs exist, claim them into an ad-hoc single batch (or return a one-group batch). To keep behavior uniform, `claim()` always returns batch shape; legacy rows get grouped into an ad-hoc batch object (no DB batch row required).
3. **Grouping key**
   - Group leads by Sales Officer user id (`salesOfficerId`) — matches "same SO login". Include branch metadata on the group (from branch or first lead's branch).
   - Sort groups by SO name / id for deterministic order. Within group sort by queuedAt, id.
4. **SO credentials only (not on each lead); snake_case group keys**
   - Each group carries `branch_id`, `branch_name`, `so_id`, `so_name`, `icrop_login_id`, `icrop_login_password`, `leads` (matches the approved proposal and the user's `branch_id` sketch). Per-lead object uses camelCase matching the user's lead structure + per-lead `jobId` (= `IcropLog.id`) and `leadId`.
5. **Per-lead finish unchanged**
   - `/api/icrop/webhook` already takes `{jobId, leadId, status, reference?, message?}` and calls `finish()`. Keep it unchanged.
6. **Missing fields**
   - Include `middleName: null` and `gender: null` in each lead payload until collected in CRM (documented).

## Risks / Trade-offs
- [Mixed-branch SO] SO user usually belongs to one branch; group uses `so.branch?.name` ?? lead branch and documents this. → acceptable.
- [Schema migration] Add table/FK via Prisma schema + `prisma/manual-sql/add-icrop-batches.sql` for existing DBs.

## Migration Plan
1. Apply SQL (`CREATE TABLE "IcropBatch"`, add `batchId` column/index/FK on `IcropLog`).
2. Run `prisma generate`, deploy app.
