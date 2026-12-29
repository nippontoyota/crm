# Design

## Context

`LeadActions` in `src/app/(app)/leads/[id]/lead-actions.tsx` is shown to ADMIN and the assigned CAC (`canAct` in `src/app/(app)/leads/[id]/page.tsx`). `UsedCarButton` in `src/app/(app)/leads/[id]/used-car-button.tsx` is a disabled placeholder. `QualifiedFields` already implements the Replacement trade-in block, Hand over to Team Leader, and Follow-up sections; `QualifiedSchema` and `parseQualified`/`markQualified` in `src/app/(app)/leads/actions.ts` enforce the validation and handover side effects for the full qualified form.

## Goals / Non-Goals

**Goals:**
- Make `Used car` a working CAC action that collects only the trade-in, handover, and follow-up fields from qualified-lead collection.
- Reuse the existing option lists, dependent dropdown behavior, and validation rules so the two forms cannot drift.
- Qualify and hand over the lead using the same ownership-clearing behavior as `markQualified`.

**Non-Goals:**
- Requiring the rest of `QualifiedSchema` (Interested model, Customer Detail, Customer, Purchase) on the Used car path.
- Adding a new `LeadStatus`, `SoStatus`, or `LeadActivity` enum value; `QUALIFIED` status and `QUALIFIED` activity are reused.
- Changing the `Used car` button on the removed SO action bar or adding a separate dashboard view.

## Decisions

1. **Active `UsedCarButton` with `onClick`.** Keep `src/app/(app)/leads/[id]/used-car-button.tsx`, remove `disabled`, and accept `onClick`, so the CAC/Admin action grid keeps its existing four-button layout.
2. **Dedicated `UsedCarForm` and `UsedCarSchema`.** Factor the trade-in validation (Maker/Model against `icrop-options.json`, KM 0–2,000,000, year 1998–current year, optional Ownership type) into a shared refinement helper used by both `QualifiedSchema` and `UsedCarSchema`. `UsedCarSchema` additionally requires `branchId`, `teamLeaderId`, `leadCategory`, and `nextFollowUp`, and allows optional `remarks`.
3. **Reuse qualified options and defaults.** `UsedCarForm` takes the same `QualifiedOptions` and `QualifiedDefaults` already passed to `QualifiedForm`, so Maker/Model/Branch/Team Leader/Lead category pre-fill from stored values, and Team Leader options carry the MTD lead count label.
4. **`markUsedCar` mirrors `markQualified` handover semantics.** After `assertCanAct` and validating that `teamLeaderId` is an active Team Leader in `branchId`, update `status = QUALIFIED`, `tradeIn = "Yes"`, the five trade-in columns, `branchId`, `teamLeaderId`, `leadCategory`, `nextFollowUpAt`, `lastRemarks`, `lastActionAt`, `qualifiedAt`, and clear `pendingReason`/`lostReason`/`lostDetail`. When `teamLeaderId` differs from the lead's current Team Leader, clear SO assignment and SO stage fields exactly as `markQualified` does. Write a `QUALIFIED` activity with `detail: "Team Leader: <name> · Used car"` and `reason: TL_ASSIGNED` when the TL changed.
5. **Other qualified fields are untouched.** The Used car form does not clear or overwrite `modelId`, `firstName`, `customerCategory`, finance, purchase plan, etc.

## Risks / Trade-offs

- [Qualified leads with only trade-in + handover fields may have blank i-CROP customer fields] → Accepted per the requested scope; `/api/icrop/next` returns nullable fields and `markQualified` can still be used to complete the full qualified form when needed (the `Qualified` button is hidden once `status === "QUALIFIED"`, so completing them later requires an admin or direct edit; see Open Questions).
- [Validation drift between the two forms] → Shared trade-in refinement and shared `QualifiedOptions` / `QualifiedDefaults` types prevent the option lists and rules from diverging.

## Open Questions

- Once a lead is `QUALIFIED` via Used car, should the `Qualified` button remain available to fill in the remaining qualified fields? Current behavior hides it when `status === "QUALIFIED"`; no change is included here unless requested.
