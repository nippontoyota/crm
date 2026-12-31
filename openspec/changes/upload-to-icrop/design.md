# Design

## Context

The admin dashboard needs an "Upload to i-CROP" section that displays leads ready for i-CROP integration and tracks which leads have already been uploaded. This addresses the need for batch processing of leads through the i-CROP automation system.

**Existing related components:**
- `src/lib/icrop-jobs.ts` - Contains `enqueue()` function to queue leads for i-CROP processing
- `src/app/api/icrop/next/route.ts` - Existing API endpoint that claims and returns a single lead for i-CROP processing
- `src/app/(app)/leads/[id]/page.tsx` - Lead detail page that shows i-CROP automation log
- `src/lib/lead-options.ts` - Contains lead source/option constants used throughout
- `src/lib/lead-counts.ts` - Contains count functions with pagination and filtering
- `src/app/(app)/dashboard/` - Admin dashboard pages with role-based views

**Current state:** The system already supports individual lead i-CROP processing via the `/api/icrop/next` endpoint and per-lead i-CROP logs. There is no batch upload or bulk enqueue functionality for the admin dashboard.

## Goals / Non-Goals

**Goals:**
- Display a table of leads ready for i-CROP upload (status: QUALIFIED or PENDING, not yet uploaded)
- Provide pagination for the leads table
- Allow filtering by branch and model
- Show lead details including branch, Team Leader, Sales Officer in each row
- Indicate whether each lead has already been uploaded to i-CROP (icropFilledAt field)
- Display a second table of already uploaded i-CROP leads (icropFilledAt is set)
- Provide "Upload to i-CROP" button to enqueue selected leads for processing
- Create an API endpoint for batch enqueueing leads
- Keep the existing per-lead i-CROP flow unchanged

**Non-Goals:**
- Modifying the i-CROP webhook processing logic
- Changing the per-lead i-CROP detail display
- Adding new database columns or Prisma schema changes
- altering the existing lead status logic or qualification flow
- Building a full i-CROP form submission UI (only enqueue/processing trigger)

## Decisions

1. **Ready leads status**: Leads with `status` = `QUALIFIED` or `PENDING` and `icropFilledAt` = null are considered "ready for i-CROP upload". This includes leads that have been qualified and are waiting to be processed.

2. **Already uploaded leads**: Leads where `icropFilledAt` is not null have already been through the i-CROP process and will be shown in a separate table.

3. **Branch filter**: Filter leads by `branchId` using the existing `Branch` model. The filter will show all branches or allow selection of a specific branch.

4. **Model filter**: Filter leads by `modelId` using the existing `CarModel` model. Models will be fetched from the database.

5. **Table row data**: Each row will show:
   - Lead number and name
   - Phone
   - Source label
   - Model name (or "—" if not set)
   - Team Leader name (or "—" if not set)
   - Sales Officer name (or "—" if not set)
   - i-CROP uploaded status (badge: "Uploaded" or "Ready")

6. **Upload action**: When the "Upload to i-CROP" button is clicked, selected lead IDs will be sent to a new API endpoint `/api/icrop/upload-batch` that enqueues them for i-CROP processing using the existing `enqueue()` function from `icrop-jobs.ts`.

7. **Pagination**: Will use the existing `PAGE_SIZE` constant from `src/lib/lead-list.ts` (default 20) with standard Next.js pagination pattern.

8. **API endpoint**: New POST endpoint at `/api/icrop/upload-batch` that:
   - Requires admin role
   - Accepts a list of lead IDs
   - Calls `enqueue()` for each lead
   - Returns results (success/failure per lead)
   - Revalidates lead counts and paths

## Risks / Trade-offs

- [Existing `enqueue()` function is designed for single-lead use] → The new batch API will call it in a loop or transaction, which may be slower for large batches but preserves existing logic.
- [Cache revalidation on every upload] → Will revalidate lead counts and paths after batch upload, similar to other batch operations.
- [Concurrent uploads] → Multiple simultaneous uploads may race on the `icropPushRequestedAt` field; the existing `enqueue()` function handles this with `$transaction`.