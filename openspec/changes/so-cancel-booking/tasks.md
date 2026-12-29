# Tasks

## 1. Schema, options, and duplicate policy

- [x] 1.1 Add `BOOKING_CANCELLED` to the `SoStatus` enum in `prisma/schema.prisma`, add `prisma/add-booking-cancelled-status.sql`, apply it to the database, and verify with `npx prisma validate` and `npx prisma generate`.
- [x] 1.2 Add `SO_BOOKING_CANCEL_REASONS`, `BOOKING_CANCELLED` label and badge in `src/lib/lead-options.ts`, `SoCancelBookingSchema` in `src/lib/lead-schemas.ts`, and include `BOOKING_CANCELLED` in `isTerminalLead` in `src/lib/duplicate-policy.ts`; verify with a focused policy check.
- [x] 1.3 Update `openspec/changes/duplicate-lead-ownership-rules` terminal-status requirement to include `BOOKING_CANCELLED`.

## 2. Server action and UI

- [x] 2.1 Add `cancelBooking` in `src/app/(app)/leads/so-actions.ts` restricted to the assigned Sales Officer and `BOOKED` status, clearing booking data and recording a `BOOKING_CANCELLED` activity.
- [x] 2.2 Add `CancelBookingForm` and conditional button swap in `src/app/(app)/leads/[id]/so-lead-actions.tsx`, pass `soStatus` and cancel permission from `src/app/(app)/leads/[id]/page.tsx`, and add the activity label and outcome text.
- [x] 2.3 Include `BOOKING_CANCELLED` in Sales Officer Lost lists and counts (`src/lib/lead-counts.ts`, `src/lib/sales-list.ts`, `src/app/(app)/dashboard/so-dashboard.tsx`, plus team/lead views).

## 3. Verification

- [x] 3.1 Run `npx tsc --noEmit`, `npm run lint`, `npm run build`, and `openspec validate "so-cancel-booking" --strict` plus `openspec validate "duplicate-lead-ownership-rules" --strict`.
