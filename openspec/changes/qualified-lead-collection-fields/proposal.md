# Proposal

## Why

The qualified-lead data collection form is shared by the Qualified action drawer and the CAC/Sales Officer "Add lead" pages, but its fields and dropdown choices were only defined in code. Seven i-CROP fields (Activity Memo, Follow-up Category, Mode/Source, Sub-source, Contact Method, Status "Continue", and Next Activity) have now been removed from collection, so an explicit field-by-field reference is needed to keep the UI, validation, and documentation aligned.

## What Changes

- Document the exact fields, required/optional status, input types, and dropdown options for every section of qualified-lead data collection.
- Document the contact and source selection shown above the qualified sections on the Add Lead form, including role-specific dropdowns.
- Document conditional sections and dependent dropdowns (Customer category → Subcategory, Demand Structure = Replacement → Maker/Model, Branch → Team Leader, address gated by `COLLECT_QUALIFIED_ADDRESS`).
- Record that Activity Memo, Follow-up Category, Mode/Source, Sub-source, Contact Method, Status ("Continue"), and Next Activity are not collected, and that their validation is removed while existing stored values remain displayable.

## Capabilities

### New Capabilities

- `qualified-lead-collection`: Field and dropdown contract for the qualified-lead form used when qualifying a lead or adding a qualified lead.

### Modified Capabilities

None.

## Impact

- Documentation only; no additional application code changes beyond the already-applied field removal.
- References `src/app/(app)/leads/qualified-fields.tsx`, `src/app/(app)/leads/new/add-lead-form.tsx`, `src/lib/lead-schemas.ts`, `src/lib/lead-options.ts`, `src/lib/icrop.ts`, `src/lib/icrop-options.json`, and `src/lib/lead-form-options.ts` as sources of truth for option lists.
