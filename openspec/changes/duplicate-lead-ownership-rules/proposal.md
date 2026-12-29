# Proposal

## Why

Duplicate phone numbers are currently accepted silently on manual and API lead creation, and Excel uploads only notify owners when the incoming source is new. Sales Officers, Team Leaders, and CACs therefore create competing leads for the same customer without knowing who already owns it or that the customer has enquired again.

## What Changes

- Define re-openable terminal states as CAC `LOST`, Sales Officer `LOST`, Sales Officer `BOOKING_CANCELLED`, and Sales Officer `RETAILED`. An active `BOOKED` lead still blocks duplicates.
- Block a Sales Officer from adding a phone number already owned by another Sales Officer in the same branch, showing "Same lead assigned to this SO". Allow the same phone from a Sales Officer in a different branch.
- Allow any CRM lead-add path to create a lead when every matching lead is in a terminal state.
- Notify the assigned Sales Officer and/or Team Leader on every repeat enquiry about their active lead, across manual add, Excel upload, and API intake.
- Notify the assigned CAC with "IT is marked as pending/not qualified but repeatedly making enquirey" when a repeat enquiry matches their `PENDING` or `LOST` ("not qualified") lead.
- Block an SO/TL Walk-in lead whose phone matches an active lead in the same branch; allow terminal matches and cross-branch Walk-ins.
- When CAC1 owns a `LOST` lead for a phone and CAC2 qualifies that phone, update the existing lead's CAC ownership to CAC2 and still create CAC2's qualified lead linked as a duplicate.
- Reject an add by CAC2 when an active `QUALIFIED` lead for that phone belongs to CAC1, showing "Already qualified to this CAC" and notifying CAC1 even though no new lead is created.
- Send repeat-enquiry notifications for blocked attempts as well, and remove the existing-source suppression for Sales-side notifications on Excel uploads.

## Capabilities

### New Capabilities

- `lead-deduplication`: Phone-based duplicate restrictions, branch and Walk-in rules, terminal-state exceptions, CAC ownership transfer, and repeat-enquiry notifications across all lead-add paths.
- `lead-upload-duplicate-review`: Updated repeat-enquiry notification behavior for accepted duplicate upload rows (capability introduced by the `upload-duplicate-review` change, not yet archived).

### Modified Capabilities

None.

## Impact

- Central lead creation in `src/lib/leads.ts`, plus `addLead`, `uploadLeads`, and `parseUploadFile` in `src/app/(app)/leads/actions.ts` and external intake in `src/app/api/leads/route.ts`.
- Add-lead and upload UI in `src/app/(app)/leads/new/add-lead-form.tsx` and `src/app/(app)/leads/upload/upload-form.tsx` for blocked-submission messages.
- Additive `LeadNotification` schema/migration for notification type, message, and enquiry context when no new lead is created; notification display in `src/app/(app)/notifications/page.tsx` and `src/app/(app)/dashboard/cac-dashboard.tsx`.
- Supersedes the "Accepted duplicate source was already recorded" suppression scenario in `openspec/changes/upload-duplicate-review/specs/lead-upload-duplicate-review/spec.md`.
