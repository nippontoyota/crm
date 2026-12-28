# Proposal

## Why

Excel uploads can contain phone numbers that already belong to leads in the CRM. Today those rows are created and flagged afterward, so admins cannot decide during upload whether a matching row should be kept. A review step lets admins make that decision before creation and retain each accepted source for the matched customer.

## What Changes

- Add a Duplicate review tab to the lead upload section, with a count of uploaded rows matching existing leads by normalized phone number.
- Show each uploaded row alongside its matching existing lead so an admin can compare the contact and lead details.
- Let the admin accept a match to create the uploaded row and mark it as a duplicate of the existing lead, or reject it to skip that uploaded row.
- When an accepted row has a different source, preserve the primary source and add the incoming source to the source provenance of the matched lead and accepted duplicate.
- When the matched CRM lead is Lost or Retailed, add a remark to the accepted duplicate's history recording that prior outcome and the matched lead number.
- When an accepted duplicate from another source matches a CRM lead assigned to a Sales Officer and/or Team Leader, notify each assigned user with details of the existing lead and repeat enquiry.
- Let assigned CACs, Sales Officers, and Team Leaders view and mark their notifications, removing only the notification record while retaining both leads and their source history.
- Rejecting a row leaves its matched lead unchanged; no existing leads are deleted or merged.
- Require every detected match to have an explicit decision before completing the upload, and verify the match again when applying the upload.
- Report accepted, rejected, and invalid rows in the upload result.

## Capabilities

### New Capabilities

- `lead-upload-duplicate-review`: Review phone-matched Excel upload rows, decide whether to create them, and retain every accepted source for the matched customer.

### Modified Capabilities

None.

## Impact

- Lead upload preview and commit actions in `src/app/(app)/leads/actions.ts`.
- Upload section tabs and review UI in `src/app/(app)/leads/upload/page.tsx` and `upload-form.tsx`.
- Duplicate relationships continue to use `Lead.duplicateOfId`; `Lead.additionalSources` records extra accepted source labels without changing the primary source used by routing.
- Additive database schema update for `Lead.additionalSources`, plus source labels in lead lists, lead details, and source filters/reports.
