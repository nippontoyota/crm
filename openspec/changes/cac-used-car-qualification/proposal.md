# Proposal

## Why

The CAC "Used car" button on the lead detail page is a disabled placeholder. CACs need a way to record a used-car / replacement enquiry with the i-CROP trade-in details and hand the lead to a Team Leader without completing every field of the full Qualified form.

## What Changes

- Replace the disabled `UsedCarButton` in `LeadActions` with an active **Used car** button that opens a drawer for assigned CACs and ADMINs.
- Collect the Replacement trade-in block (Maker, Model, KM driven, Model Year, Ownership type) plus Branch, Team Leader, Lead category, Next follow-up date, and Remarks, reusing the same option lists, dependent dropdowns, and validation rules as qualified-lead collection.
- Add `UsedCarSchema` and the `markUsedCar` server action: store `tradeIn = "Yes"`, the five trade-in fields, handover and follow-up fields, set `status = QUALIFIED`, clear the assigned Sales Officer when the Team Leader changes (matching `markQualified`), and write a `QUALIFIED` activity.

## Capabilities

### New Capabilities

- `cac-used-car-qualification`: CAC used-car/replacement qualification flow, fields, validation, status transition, and activity history.

### Modified Capabilities

None (`qualified-lead-collection-fields` documents the shared field, dropdown, and option reference).

## Impact

- `src/app/(app)/leads/[id]/used-car-button.tsx`, `src/app/(app)/leads/[id]/lead-actions.tsx`, `src/app/(app)/leads/[id]/used-car-form.tsx` (new).
- `src/lib/lead-schemas.ts` (`UsedCarSchema`), `src/app/(app)/leads/actions.ts` (`markUsedCar`), `src/components/ui.tsx` (shared `Select` reuse).
- No database or enum changes: all target columns already exist on `Lead` and `LeadActivity`.
