# Tasks

## 1. Server-side duplicate review data and decisions

- [x] 1.1 Return CRM and earlier-workbook match details for duplicate upload rows, with row identity stable across preview and commit; verify preview rows identify each match and its source.
- [x] 1.2 Validate explicit accept/reject decisions against a freshly parsed upload, abort before assignment or creation if a duplicate lacks a decision, and exclude rejected rows from creation and assignment; verify accepted and rejected counts in the upload result.
- [x] 1.3 Add an additive `Lead.additionalSources` field and SQL migration; verify the Prisma schema and migration agree.
- [x] 1.4 Add a notification model and additive SQL migration; verify the notification references, indexes, and deletion relationships.

## 2. Upload preview review UI

- [x] 2.1 Add All rows and Duplicate review tabs with a duplicate count, compare each uploaded row against its match, and provide Accept and Reject controls; verify changing decisions updates the review and incomplete rows are clearly identified.
- [x] 2.2 Require decisions before submission, preserve accepted decisions through commit, and show accepted/rejected outcomes; verify changing files clears prior decisions and existing unassigned rows remain unaffected.
- [x] 2.3 Accumulate distinct source labels on the matched lead and accepted duplicate only; verify accepting adds both sources and rejecting adds neither.
- [x] 2.4 Display additional source labels in lead lists, detail views, and source filters/reports while preserving primary-source routing; verify source assignment still uses the primary source.
- [x] 2.5 Add a prior Lost or Retailed outcome remark to the CREATED activity for accepted matches; verify rejected rows receive no remark.
- [x] 2.6 Create a notification for the assigned CAC when an accepted upload duplicate matches an assigned Pending lead; rejected rows and unassigned pending leads create none.
- [x] 2.7 Add CAC dashboard notification details and a Mark action that deletes only the notification; both lead records remain.
- [x] 2.8 Notify both the assigned Sales Officer and Team Leader when an accepted duplicate introduces a source not already recorded; notify the single assigned sales-side user when only one is assigned, and avoid duplicate notifications for a previously recorded source.
- [x] 2.9 Expose role-scoped repeat-enquiry notifications and Mark actions to assigned Sales Officers and Team Leaders; each user can clear only their own notification and both leads remain.

## 3. Integration verification

- [x] 3.1 Run the project lint and production build commands and inspect the upload flow for duplicate, non-duplicate, rejected, and stale-preview cases.
