# Tasks

## 1. Validation and server action

- [x] 1.1 Factor the Replacement trade-in validation into a shared helper in `src/lib/lead-schemas.ts` and add `UsedCarSchema` (Maker, Model, KM driven, Model Year, Ownership type, Branch, Team Leader, Lead category, Next follow-up, Remarks); verify with a focused schema check.
- [x] 1.2 Add `markUsedCar` in `src/app/(app)/leads/actions.ts` restricted to ADMIN or the assigned CAC, qualifying the lead with `tradeIn = "Yes"`, the trade-in fields, handover fields, follow-up fields, TL-change SO clearing, and a `QUALIFIED` activity.

## 2. UI

- [x] 2.1 Enable `UsedCarButton` with `onClick` and render the `Used car` drawer via a new `UsedCarForm` in `src/app/(app)/leads/[id]/used-car-button.tsx` reusing `QualifiedOptions`/`QualifiedDefaults` and trade-in, handover, and follow-up entries.
- [x] 2.2 Wire the button in `src/app/(app)/leads/[id]/lead-actions.tsx` to open the drawer and close it on successful submission with a toast.

## 3. Verification

- [x] 3.1 Run `npx tsc --noEmit`, `npm run lint`, `npm run build`, and `openspec validate "cac-used-car-qualification" --strict`.
