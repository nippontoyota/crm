
# Proposal: Upload to i-CROP

## Overview
Add an "Upload to i-CROP" section to the admin dashboard that allows admins to:
- View leads ready for i-CROP upload (QUALIFIED or PENDING status, not yet uploaded)
- View already uploaded i-CROP leads
- Filter leads by branch and model
- Batch-enqueue selected leads for i-CROP processing via a new API endpoint

## Changes

### 1. New API endpoint: POST /api/icrop/upload-batch
- Accepts `{ leadIds: number[] }` 
- Verifies admin role
- Enqueues each lead for i-CROP processing using the existing `enqueue()` function
- Returns per-lead results with success/failure status
- Revalidates lead counts and dashboard paths after completion

### 2. New dashboard page: /dashboard/upload-to-icrop
- Displays two tables:
  - "Ready for i-CROP upload": Leads with status QUALIFIED or PENDING that haven't been uploaded yet
  - "Already uploaded i-CROP leads": Leads where icropFilledAt is set
- Supports branch and model filtering
- Supports pagination (default 20 per page)
- Shows lead details in table rows: lead no, name, phone, source, model, TL, SO, i-CROP status
- Includes "Upload to i-CROP" modal to confirm batch enqueue
- Shows upload results with per-lead success/failure breakdown

### 3. Dashboard quick action
- Added "Upload to i-CROP" link to the admin dashboard quick actions section

### 4. OpenSpec artifacts
- design.md: Detailed design document
- spec.md: Specifications with requirements
- tasks.md: Implementation tasks
- proposal.md: This proposal document
