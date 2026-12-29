# Design

## Context

Excel preview and upload currently parse the workbook independently, and `createLeads` marks matching phones through `duplicateOfId` while still creating every valid row. The upload form is client state tied to the selected workbook, while the server action remains the authority for parsing and creating leads.

## Goals / Non-Goals

**Goals:**
- Keep duplicate decisions attached to the selected workbook preview.
- Require an explicit decision for every phone match both against CRM leads and within the workbook.
- Prevent a stale preview from silently creating a newly matched duplicate.
- Preserve existing assignment and unassigned-lead behavior for rows that are created.
- Preserve all accepted source provenance without changing the primary source used for CAC routing and source-based assignment.

**Non-Goals:**
- Change duplicate handling for manual or API lead creation.
- Merge or delete existing CRM leads.
- Add durable duplicate-review records after an upload finishes.

## Decisions

1. **Place review in the upload preview.** Add `All rows` and `Duplicate review` tabs within the active upload preview. This keeps file-specific decisions in the same form and avoids a separate route or persisted review queue.

2. **Key decisions by workbook row number.** A decision map keyed by Excel row remains stable when preview and commit parse the same file. Clear decisions whenever the selected file or preview changes.

3. **Annotate parsed rows with a match descriptor.** The preview action returns duplicate match details for either a CRM lead (lead id/number, name, phone, source, created date, CAC, branch, and Sales Officer where available) or an earlier workbook row. The UI presents both records side by side with Accept and Reject controls.

4. **Resolve workbook matches in row order.** Existing CRM matches use the latest matching lead by id, consistent with `createLeads`. For repeated workbook phones, the later row points to the earlier valid workbook row. `createLeads` establishes duplicate relationships among the subset actually accepted for creation.

5. **Reparse and validate decisions at commit.** The upload action reparses and recomputes matches. If any currently matched row lacks a decision, abort before assignment or creation and return an actionable error. Rejected rows are removed before CAC assignment, upload counters, and lead creation; accepted and ordinary rows retain their original order.

6. **Keep decisions transient.** No schema changes are needed. Accepted records use the existing `duplicateOfId` field; rejected rows are reported in the result and are not stored as leads.

7. **Store additional source provenance separately.** Add a `Lead.additionalSources` string array. On acceptance, append the incoming source label to both the matched lead and the new duplicate, de-duplicating labels. Keep `Lead.source` and `leadSubSource` as the primary source for routing and assignment, and show additional sources alongside it in lead views and source filters/reports. Rejection performs no source update.

8. **Record prior terminal outcomes in lead history.** Read both CAC `status` and Sales Officer `soStatus` from the CRM match. If either indicates Lost, or the sales stage is Retailed, attach a concise prior-outcome remark to the new lead's existing CREATED activity. Rejected rows receive no activity.

9. **Persist repeat-enquiry notifications.** During the same lead-creation transaction, compare the accepted incoming source with the matched lead's recorded source provenance. For a source not already recorded, notify the assigned Sales Officer and Team Leader independently. Preserve the existing behavior of notifying the assigned CAC when the matched lead's CAC status is Pending. Store a notification per recipient and references to both leads. Make notifications visible and markable to CACs, Sales Officers, and Team Leaders; marking deletes only that recipient's notification row.

## Risks / Trade-offs

- [Workbook changes between preview and commit] → The server reparses the submitted file and rechecks matches; decision keys are Excel row numbers, and the browser retains the same selected file for both form actions.
- [Existing phone values with inconsistent formatting] → Incoming phone values are normalized before matching. Existing leads are compared using their stored phone values, which are normalized by current application create paths; legacy formatting may need a later data cleanup if discovered.
- [Source reporting changes] → Keep the primary source field unchanged and include additional source labels in display and source filtering/reporting, so routing still uses one recognized primary category.
- [Concurrent uploads create a match after the final lookup] → Commit-time rechecking narrows this window, but the existing create helper does not serialize separate simultaneous upload transactions. A stronger cross-upload lock can be considered if concurrent upload throughput makes this a demonstrated risk.

## Migration Plan

Apply the additive `additionalSources` column and `LeadNotification` table before deploying the updated application. Deploy the review UI, role-aware repeat-enquiry notification views, and server validation together. Rollback can remove the review flow; source values already recorded remain available as provenance, and notifications can be cleared with their leads or by an assigned user's Mark action.
