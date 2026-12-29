# Design

## Context

`createLeads` in `src/lib/leads.ts` is the single creation path used by manual `addLead`, external `POST /api/leads`, and Excel `uploadLeads`. It matches normalized phones, links `duplicateOfId` to the latest matching lead, accumulates `additionalSources`, and creates `LeadNotification` rows only when `uploadLeads` opt-in `notifyPendingDuplicates` is set. `LeadNotification` currently requires both `leadId` and `matchedLeadId` and has no type or message field. Branch, CAC, SO, TL, and `soStatus` are already stored on `Lead`. See `proposal.md` for motivation and the spec deltas for the behavior contract.

## Goals / Non-Goals

**Goals:**
- Enforce one consistent duplicate/ownership policy across manual add, Excel upload, and API intake.
- Allow notifications for repeat enquiries even when the add is rejected and no new lead exists.
- Reuse existing phone normalization, `duplicateOfId`, and `additionalSources` mechanisms.

**Non-Goals:**
- Adding a `CANCELLED` status enum value; `BOOKING_CANCELLED` is added by the `so-cancel-booking` change and included here as a terminal state.
- Merging, deleting, or mutating the status of existing leads (except CAC ownership fields in the ownership-transfer rule).
- Changing CAC round-robin assignment or source-based routing.
- Changing notification display structure beyond showing the type/message and blocked-enquiry details.

## Decisions

1. **Centralize policy in a shared helper invoked by `createLeads`.** Add a policy module (or helper in `src/lib/leads.ts`) that takes the normalized phone, submitting user, source, and all matching leads ordered by id descending, and returns an outcome: `allow`, `reject` with exact message code, or `transfer_ownership`. `createLeads` applies the outcome inside its transaction and returns per-input rejections so `addLead` can show a form error, `uploadLeads` can report rejected rows, and `POST /api/leads` can return a conflict. Alternative: duplicating checks in each entry point, which would drift between manual, upload, and API paths.

2. **Classify matches by active vs. terminal, then apply rules to the most recent active match.** Terminal = `status === "LOST" || soStatus === "LOST" || soStatus === "BOOKING_CANCELLED" || soStatus === "RETAILED"`. When no active matches exist, the terminal exception allows creation. Otherwise the latest active match carries current ownership: same-branch SO restriction (active match `salesOfficerId` belongs to a different SO in the user's branch), SO/TL Walk-in restriction (active match `branchId === user.branchId`), CAC qualified restriction (active `status === "QUALIFIED"` with `cacId !== user.id`), or CAC ownership transfer (active match `status === "LOST"` with `cacId !== user.id` and incoming user is CAC2 qualifying the phone). Cross-branch matches never trigger the SO or Walk-in restrictions.

3. **Extend `LeadNotification` additively for context and blocked enquiries.** Add `type String`, `message String?`, `enquiryDetail String?`, and `enquiryPhone String?`, and make `leadId` nullable so a rejected enquiry can notify its owner without a created lead. Keep `matchedLeadId` required. Add a unique constraint on `(recipientId, matchedLeadId, type, enquiryPhone)` for blocked-enquiry notifications so the same customer's repeated blocked attempts do not spam the owner until the notification is marked. Existing rows keep their `leadId` and remain valid.

4. **Emit notifications for every repeat enquiry, including blocked adds.** `createLeads` builds notifications from the matched lead's assigned SO/TL (for active matches) and assigned CAC (for `PENDING` or `LOST` matches), using the exact pending/not-qualified message for the CAC. Admin rejection during upload review remains a deliberate skip with no notification, per the existing upload spec.

5. **Apply CAC ownership transfer on the existing lead and still create CAC2's lead.** In one transaction, update CAC1's `LOST` lead `cacId` and `assignedAt` to CAC2 and write an `ASSIGNED` activity recording the transfer, then create CAC2's qualified lead with `duplicateOfId` pointing to CAC1's lead. CAC1's lead stays `LOST` so its history is preserved. Alternative: converting CAC1's lead directly into CAC2's qualified lead, which would overwrite the prior outcome history.

## Risks / Trade-offs

- [Two users add the same phone concurrently] → Recheck matches inside the creation transaction; this narrows the window, consistent with the existing upload commit-time recheck, without introducing a global lock.
- [Phone-only matching can conflate distinct customers] → Accepted trade-off consistent with existing duplicate detection; terminal states allow legitimate re-entry, and cross-branch adds stay allowed.
- [Rejected-enquiry notifications have no new lead to inspect] → Store `enquiryDetail` and `enquiryPhone` on `LeadNotification` and render them when `leadId` is null, alongside the matched lead summary and exact message.
- [Notification rows accumulate on repeated blocked attempts] → Unique `(recipientId, matchedLeadId, type, enquiryPhone)` suppresses duplicates until the recipient marks the notification.
- [Literal requested wording "Same lead assigned to this SO" names "this SO" although the lead is assigned to another SO] → Preserved verbatim to meet the stated requirement; see Open Questions.

## Migration Plan

Apply an additive SQL migration making `LeadNotification.leadId` nullable, adding `type`, `message`, `enquiryDetail`, and `enquiryPhone`, and adding the blocked-enquiry unique index. Deploy the notification display and policy changes together so rejection and notification behavior agree. Rollback restores the previous application code; the additive columns and nullable constraint are harmless to older code, though older code will not render newly created blocked-enquiry notifications.

Archive order: archive the `upload-duplicate-review` change before this change, because this change's `lead-upload-duplicate-review` delta uses `MODIFIED Requirements` and requires that baseline spec to exist.

## Open Questions

- Should "Same lead assigned to this SO" be reworded to name the assigned Sales Officer, or kept verbatim? This is cosmetic and does not affect the behavior contract.
