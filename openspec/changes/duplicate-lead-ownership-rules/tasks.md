# Tasks

## 1. Notification schema and migration

- [x] 1.1 Add an additive SQL migration making `LeadNotification.leadId` nullable and adding `type`, `message`, `enquiryDetail`, `enquiryPhone`, and the `(recipientId, matchedLeadId, type, enquiryPhone)` unique index; update `prisma/schema.prisma` and verify with `npx prisma validate` and migration coverage.

## 2. Central duplicate policy and notifications

- [x] 2.1 Implement the shared terminal-state, duplicate-restriction, and CAC ownership-transfer policy and wire it into `createLeads` in `src/lib/leads.ts`; verify with focused script tests covering terminal exception, same-branch SO rejection, cross-branch allowance, SO/TL Walk-in restriction, CAC qualified rejection, CAC ownership transfer, and `BOOKED` remaining active.
- [x] 2.2 Emit SO/TL and CAC repeat-enquiry notifications from `createLeads` on every repeat including blocked adds, using the exact pending/not-qualified CAC message and blocked-enquiry context; verify all add paths emit notifications without source-dedupe suppression and repeated blocked attempts dedupe until marked.
- [x] 2.3 Update `src/app/(app)/notifications/page.tsx` and `src/app/(app)/dashboard/cac-dashboard.tsx` to display the new type, message, and enquiry detail when `leadId` is null; verify rendering of both created-lead and blocked-enquiry notifications and the Mark action.

## 3. Entry-point handling

- [x] 3.1 Surface rejection messages ("Same lead assigned to this SO", "Already qualified to this CAC", Walk-in restriction) in `addLead` and `src/app/(app)/leads/new/add-lead-form.tsx`, and return a conflict response from `src/app/api/leads/route.ts`; verify the messages appear on blocked submissions.
- [x] 3.2 Update `parseUploadFile`, `uploadLeads`, and `src/app/(app)/leads/upload/upload-form.tsx` so rows blocked by the new rules are reported as rejected with their reason while notifications are still emitted and accepted rows commit; verify upload results and that admin-rejected duplicate-review rows still create no notification.

## 4. Integration verification

- [x] 4.1 Run `npx tsc --noEmit`, `npm run lint`, and `npm run build`; verify all eight rules across manual add, Excel upload, and API intake, plus `openspec validate --strict` for this change.

## Workflow follow-up

- Archive the `upload-duplicate-review` change before this change so the baseline `lead-upload-duplicate-review` spec exists for the MODIFIED delta.
- Archive `duplicate-lead-ownership-rules` after review and verify the archived specs.
