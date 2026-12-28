# Tasks

## 1. Documentation and verification

- [x] 1.1 Document qualified-lead sections, fields, required rules, and static/dependent dropdown options in `specs/qualified-lead-collection/spec.md`, including the removal of the seven i-CROP collection fields.
- [x] 1.2 Verify documented options against `src/lib/lead-options.ts`, `src/lib/icrop-options.json`, and `src/lib/lead-form-options.ts`, and verify the form and schema no longer collect or require the removed fields.
- [x] 1.3 Run `openspec validate "qualified-lead-collection-fields" --strict`, `npx tsc --noEmit`, `npm run lint`, and `npm run build`.
