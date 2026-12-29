# Proposal

## Why

Sales Officers can mark a lead as Booked, but cannot undo a booking when the customer withdraws. Cancelling needs a reason from a dropdown, with a free-text remark when the reason is `Other`, and must free the phone for a fresh enquiry under the duplicate-lead policy.

## What Changes

- Add `BOOKING_CANCELLED` to the `SoStatus` enum (with an additive PostgreSQL migration) and to labels, badges, activity history, and Sales Officer lost/closed lists.
- When a lead is `BOOKED`, replace the `Booked` action button with `Cancel Booking` for the assigned Sales Officer. The action opens a drawer with a required reason dropdown and a conditional required Remarks box when `Other` is chosen.
- Add a `cancelBooking` server action that validates the reason/remarks, sets `soStatus = BOOKING_CANCELLED`, clears the booking fields and `bookedAt`, and writes a `BOOKING_CANCELLED` activity entry.
- Treat `BOOKING_CANCELLED` as terminal in the duplicate-lead policy so a new lead for the same phone can be added, updating the existing `duplicate-lead-ownership-rules` change accordingly.

## Capabilities

### New Capabilities

- `sales-booking-cancellation`: Sales Officer cancellation of an active booking, including the reason dropdown, Other remark, status transition, and activity history.

### Modified Capabilities

None (the still-unarchived `duplicate-lead-ownership-rules` change is updated in place).

## Impact

- `prisma/schema.prisma`, `prisma/add-booking-cancelled-status.sql` (must be applied to each database before deploying).
- `src/lib/lead-options.ts`, `src/lib/lead-schemas.ts`, `src/lib/duplicate-policy.ts`, `src/lib/lead-counts.ts`, `src/lib/sales-list.ts`.
- `src/app/(app)/leads/so-actions.ts`, `src/app/(app)/leads/[id]/so-lead-actions.tsx`, `src/app/(app)/leads/[id]/page.tsx`, `src/app/(app)/dashboard/so-dashboard.tsx`.
- `openspec/changes/duplicate-lead-ownership-rules/` terminal-status requirement.
