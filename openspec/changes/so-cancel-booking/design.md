# Design

## Context

`markBooked` in `src/app/(app)/leads/so-actions.ts` sets `soStatus = "BOOKED"`, `bookedAt`, and the `booking*` columns, and overwrites the lead's core `name`, `phone`, `address1-3`, `modelId`, and `variantId`. `SoLeadActions` in `src/app/(app)/leads/[id]/so-lead-actions.tsx` currently renders the same buttons for every status. `duplicate-policy.ts` treats SO `LOST` and `RETAILED` as terminal; `BOOKED` is active.

## Goals / Non-Goals

**Goals:**
- Let the assigned SO reverse a booking with a structured reason and free-text fallback.
- Keep cancelled bookings visible in existing SO lists without adding a new dashboard tab.
- Make `BOOKING_CANCELLED` terminal in the duplicate-lead policy so a withdrawn booking does not block a fresh enquiry for the same phone.

**Non-Goals:**
- Restoring the pre-booking core `name`, `phone`, `address`, `modelId`, and `variantId` (no snapshot is stored; would require a new column and migration).
- Adding a dedicated dashboard tab or KPI card for cancelled bookings.
- Allowing ADMIN to cancel a booking.

## Decisions

1. **New `SoStatus` enum value `BOOKING_CANCELLED`** (additive SQL: `ALTER TYPE "SoStatus" ADD VALUE IF NOT EXISTS 'BOOKING_CANCELLED'`), rather than reusing `LOST`. The user explicitly wants a distinct cancelled status, while the reason records why the customer withdrew.
2. **Assigned SO only.** `cancelBooking` uses `assertSoCanAct` and additionally requires `user.role === "SALES_OFFICER"` and `lead.soStatus === "BOOKED"`.
3. **Reason dropdown + conditional remarks.** `SO_BOOKING_CANCEL_REASONS` lists common withdrawal causes plus `Other`; `SoCancelBookingSchema` requires non-empty `remarks` when `reason === "Other"`, and the drawer shows the Remarks field only then.
4. **Clearing booking data.** `bookedAt` and all eight `booking*` fields are set to `null`; `soRemarks` stores the optional/Other remarks, `soReason` stores the reason, `soNextFollowUpAt` is cleared, and `soLastActionAt` is set to now. Lead core fields remain as last saved by `markBooked`.
5. **Terminal in duplicate policy.** `isTerminalLead` includes `soStatus === "BOOKING_CANCELLED"`, and the `duplicate-lead-ownership-rules` change is updated in place to state this explicitly.
6. **Existing Lost list/count includes cancellations.** `salesCounts`, `filterSales`, and the SO dashboard's `lost` view include `BOOKING_CANCELLED` alongside `LOST`, so cancelled leads are not hidden from the officer.

## Risks / Trade-offs

- [PostgreSQL enum values cannot be removed or renamed easily] → The value is additive and uses `IF NOT EXISTS`; run the SQL file before deploying the code.
- [No pre-booking snapshot] → Core lead fields overwritten at booking time stay as-is after cancellation; documented as a non-goal.
- [Cached counts] → `revalidateTag("lead-counts")` and `revalidatePath` run on cancellation so dashboards refresh.
