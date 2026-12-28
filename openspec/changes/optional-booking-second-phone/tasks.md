# Tasks

## 1. Optional second phone validation and persistence

- [x] 1.1 Relax `BookedSchema.secondPhone` with `optionalString(z.string().max(25))` in `src/lib/lead-schemas.ts` and remove the `secondPhone` `normalizePhone`/`isValidPhone` check in `src/app/(app)/leads/so-actions.ts`, persisting `secondPhone ?? null` to `bookingSecondPhone`; verify blank input parses successfully, non-blank free-form input is stored trimmed without a 10-digit check, and `aadhaarPhone` still requires a valid 10-digit number.

## 2. Form and integration verification

- [x] 2.1 Remove `required` and label the "Second phone number" field "(optional)" in `src/app/(app)/leads/[id]/so-lead-actions.tsx`; verify the asterisk is gone and submitting the booking form without a second phone number succeeds.
- [x] 2.2 Run `npx tsc --noEmit`, `npm run lint`, and `npm run build`; verify a booking with `bookingSecondPhone = null` renders "—" in the lead's Booking details section and that a previously saved second phone number can be cleared.
