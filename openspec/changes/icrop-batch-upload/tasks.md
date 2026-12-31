# Tasks

## 1. Schema & SQL
- [x] 1.1 Add `IcropBatch` model and `batchId` relation on `IcropLog` in `prisma/schema.prisma`
- [x] 1.2 Add manual SQL migration in `prisma/manual-sql/add-icrop-batches.sql` and README note

## 2. Queue logic
- [x] 2.1 Add `enqueueBatch(leadIds, requestedBy)` creating one batch + per-lead IcropLog rows
- [x] 2.2 Add `claimBatch()` returning batch id + lead details grouped by SO and atomically marking logs PROCESSING (also cover legacy non-batch queued logs)

## 3. API & docs
- [x] 3.1 Update `src/app/api/icrop/upload-batch/route.ts` to create one batch and return batch id + per-lead results
- [x] 3.2 Update `src/app/api/icrop/next/route.ts` to return batch envelope (`jobId`, `date`, `timestamp`, `groups[]`)
- [x] 3.3 Update `src/app/(app)/dashboard/upload-to-icrop/upload-to-icrop-client.tsx` for batch response messaging
- [x] 3.4 Update `ICROP-API.md` for batch claim payload + per-lead webhook

## 4. Verification
- [x] 4.1 Run `npx tsc --noEmit` and relevant unit tests
- [x] 4.2 Run `openspec validate icrop-batch-upload --strict`
