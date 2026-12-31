# Proposal

## Why

The current i-CROP upload flow enqueues and claims leads one at a time, but the i-CROP automation must process multiple leads in one run by logging in once per Sales Officer, uploading that officer's leads, logging out, then continuing to the next officer. The upload/claim contract needs a batch payload grouped by Sales Officer while preserving per-lead result reporting.

## What Changes

- Add a batch upload contract for i-CROP automation: one admin upload creates one batch job containing multiple leads grouped by Sales Officer (login identity), with branch and SO i-CROP credentials per group.
- Change the worker claim payload from a single flat lead to a batch envelope (`jobId` = batch id, `date`, `timestamp`, `groups[]`) where each group contains the SO login details and that SO's leads in the required i-CROP lead payload structure.
- Keep i-CROP result reporting per lead (per-lead job/log id + leadId) so each lead can succeed or fail independently and only successful leads are marked uploaded.
- Update the admin Upload to i-CROP API/UI to enqueue a batch and show batch/per-lead results.
- Document the new batch claim payload and the existing per-lead webhook contract.

## Capabilities

### New Capabilities
- `icrop-batch-upload`: Batch i-CROP upload jobs grouped by Sales Officer, with a batch claim payload for automation and per-lead completion reporting.

### Modified Capabilities

## Impact

- `prisma/schema.prisma` (add `IcropBatch`, link `IcropLog` to batch)
- `prisma/manual-sql/` (SQL for new batch table/column)
- `src/lib/icrop-jobs.ts` (batch enqueue/claim, keep per-lead finish)
- `src/app/api/icrop/upload-batch/route.ts` (create one batch)
- `src/app/api/icrop/next/route.ts` (return batch grouped payload)
- `src/app/(app)/dashboard/upload-to-icrop/*` (batch result UI)
- `ICROP-API.md` (contract docs)
