# Tasks

## Phase 1: API Endpoint

### Task 1.1: Create `/api/icrop/upload-batch/route.ts`
- [ ] Implement POST endpoint that accepts `{ leadIds: number[] }`
- [ ] Verify admin role using `assertRole("ADMIN")`
- [ ] For each lead ID, call `enqueue(leadId, adminId)` from `icrop-jobs.ts`
- [ ] Handle errors per lead (already uploaded, terminal status, etc.)
- [ ] Return per-lead results: `{ leadId, success, jobId, error? }`
- [ ] On success, revalidate lead counts and dashboard paths
- [ ] Return overall summary: total, succeeded, failed

### Task 1.2: Update `src/lib/icrop-jobs.ts` if needed
- [ ] Ensure `enqueue()` can handle the batch scenario or create a new batch function
- [ ] Add any necessary transaction support for batch operations

## Phase 2: Dashboard Page

### Task 2.1: Create `/src/app/(app)/dashboard/upload-to-icrop/page.tsx`
- [ ] Fetch leads ready for i-CROP (status QUALIFIED or PENDING, icropFilledAt is null)
- [ ] Fetch already uploaded leads (icropFilledAt is not null)
- [ ] Implement branch filter (fetch branches, filter leads by branchId)
- [ ] Implement model filter (fetch car models, filter leads by modelId)
- [ ] Implement pagination (PAGE_SIZE from lead-list.ts)
- [ ] Display "Ready for upload" table with row data: lead no, name, phone, source, model, TL, SO, upload status
- [ ] Display "Already uploaded" table with lead details
- [ ] "Upload to i-CROP" button that triggers batch enqueue
- [ ] Handle selection state for multiple lead selection

### Task 2.2: Create supporting components if needed
- [ ] Table component for i-CROP leads
- [ ] Filter components for branch and model
- [ ] Pagination component
- [ ] Upload confirmation modal

## Phase 3: Integration and Testing

### Task 3.1: Connect API and page
- [ ] Ensure the page calls the `/api/icrop/upload-batch` endpoint on button click
- [ ] Verify revalidation works correctly after upload
- [ ] Test with sample data

### Task 3.2: OpenSpec validation
- [ ] Run `openspec status --change "upload-to-icrop" --json` to verify change status
- [ ] Ensure all artifacts are correctly structured