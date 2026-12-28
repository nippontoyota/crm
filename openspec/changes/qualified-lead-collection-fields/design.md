# Design

## Context

`QualifiedFields` in `src/app/(app)/leads/qualified-fields.tsx` is shared by the Qualified drawer (`src/app/(app)/leads/[id]/lead-actions.tsx`) and the Add Lead form (`src/app/(app)/leads/new/add-lead-form.tsx`). Option lists come from `src/lib/lead-options.ts`, `src/lib/icrop.ts` / `src/lib/icrop-options.json`, and `src/lib/lead-form-options.ts`; validation lives in `QualifiedSchema` and `ContactSchema` in `src/lib/lead-schemas.ts`. The seven i-CROP collection fields were removed from the form and from `QualifiedSchema`; see `proposal.md` and the spec delta for the documented contract.

## Goals / Non-Goals

**Goals:**
- Give a single, testable reference for every field, dropdown, and conditional rule in qualified-lead collection.
- Keep documented option lists traceable to the constants that generate them.

**Non-Goals:**
- Changing form behavior, validation, or database columns.
- Documenting Sales Officer outcome actions (Follow-up, Lost, Booking, Retail) or the Excel upload preview, which have separate forms.

## Decisions

1. **Document current behavior as a capability spec.** The change uses `ADDED Requirements` for the new `qualified-lead-collection` capability with tables mirroring the sections of `QualifiedFields` and `AddLeadForm`.
2. **Reference live option sources rather than hard-coding counts in code.** Static option arrays are listed verbatim in the spec; dynamic lists (models, variants, makers, models per maker, branches, Team Leaders, geo hierarchy, active CACs) are described by their source and dependency.
3. **Keep legacy i-CROP data readable.** The database columns, lead detail display, and `/api/icrop/next` response are unchanged so leads qualified before the removal keep their recorded values.

## Risks / Trade-offs

- [Option lists can drift when i-CROP options or `lead-options.ts` change] → The spec records the exact current lists; update this capability when those constants change.
- [`COLLECT_QUALIFIED_ADDRESS` is currently false] → Address fields are documented as conditional, so enabling the flag later does not invalidate the spec.
