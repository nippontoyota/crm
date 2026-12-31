# Spec Delta: Upload to i-CROP

## Purpose

Provides the admin dashboard with the ability to view leads ready for i-CROP upload, track already-uploaded leads, and batch-enqueue leads for i-CROP processing via a new API endpoint.

## ADDED Requirements

### Requirement: Admin dashboard "Upload to i-CROP" page
The system SHALL provide an admin dashboard page at `/dashboard/upload-to-icrop` that displays two tables:
- **Ready for upload**: Leads with status QUALIFIED or PENDING that have not yet been uploaded to i-CROP.
- **Already uploaded**: Leads that have `icropFilledAt` set, indicating they have been through the i-CROP process.

#### Scenario: Admin views the Upload to i-CROP page
- **WHEN** an Admin user navigates to `/dashboard/upload-to-icrop`
- **THEN** the page loads showing two tables: "Ready for i-CROP upload" and "Already uploaded i-CROP leads"

### Requirement: Branch and model filtering
The "Ready for upload" table SHALL provide filters to narrow leads by branch and model.

#### Scenario: Admin filters by branch
- **WHEN** an Admin selects a branch from the branch filter
- **THEN** the "Ready for upload" table shows only leads associated with that branch

#### Scenario: Admin filters by model
- **WHEN** an Admin selects a model from the model filter
- **THEN** the "Ready for upload" table shows only leads for that model

### Requirement: Table row data
Each row in the "Ready for upload" table SHALL display:
- Lead number (L-XXXXX) and lead name
- Phone number
- Source label (formatted per lead-source conventions)
- Model name (or "—" if not set)
- Team Leader name (or "—" if not set)
- Sales Officer name (or "—" if not set)
- i-CROP uploaded indicator (badge showing "Ready" or "Uploaded")

#### Scenario: Row displays lead details
- **WHEN** hovering over or viewing a row in the "Ready for upload" table
- **THEN** the row shows: lead no, name, phone, source, model, TL, SO, and upload status

### Requirement: Pagination
Both tables SHALL support pagination with a default page size of 20 leads per page.

#### Scenario: Pagination controls appear
- **WHEN** the number of leads exceeds the page size
- **THEN** pagination controls (page numbers, prev/next) appear under each table

### Requirement: "Upload to i-CROP" button
The "Ready for upload" table SHALL include a button or action to enqueue selected leads for i-CROP processing.

#### Scenario: Admin selects leads and clicks Upload
- **WHEN** an Admin selects one or more leads from the "Ready for upload" table and clicks "Upload to i-CROP"
- **THEN** the system sends the selected lead IDs to the `/api/icrop/upload-batch` endpoint

#### Scenario: Batch enqueue execution
- **WHEN** the `/api/icrop/upload-batch` endpoint receives lead IDs
- **THEN** it enqueues each lead for i-CROP processing using the existing `enqueue()` function, sets `icropPushRequestedAt` on the lead, and returns per-lead results

### Requirement: API endpoint for batch upload
The system SHALL provide a new POST API endpoint at `/api/icrop/upload-batch` that:

- Accepts a JSON body with `{ leadIds: number[] }`
- Requires admin authentication
- Enqueues each lead for i-CROP processing
- Returns per-lead results including job ID, status, and any errors
- Revalidates lead counts and dashboard paths after completion

#### Scenario: Successful batch upload
- **WHEN** the admin submits lead IDs for upload
- **THEN** each lead is enqueued, `icropPushRequestedAt` is set, and the response includes per-lead job IDs and success status
- **THEN** the dashboard revalidates lead counts and the tables update to reflect the new status

#### Scenario: Failed lead in batch
- **WHEN** a lead cannot be enqueued (e.g., already has icropFilledAt set, or is in a terminal status)
- **THEN** the response includes an error for that specific lead, but other leads are still processed
- **THEN** the dashboard shows updated status for each lead

## Modified Files (reference)

- `src/app/(app)/dashboard/upload-to-icrop/page.tsx` - New page component
- `src/app/api/icrop/upload-batch/route.ts` - New API endpoint
- `src/lib/lead-counts.ts` - May need revalidation tag updates