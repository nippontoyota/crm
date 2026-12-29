# Proposal

## Why

Sales Officers cannot save a booking unless they enter a second phone number, even when the customer has provided only one number. The phone is optional in practice, so the requirement blocks real bookings without adding customer data.

## What Changes

- Make the second phone number optional in the booking details form and submission validation.
- Accept a booking with no second phone number and store no value for it.
- Do not enforce the 10-digit phone format on the second phone number; when provided, store the trimmed value as-is.
- Keep the primary phone linked to Aadhaar required and subject to the existing 10-digit validation.
- Update the booking capability specification to state the second phone number is optional and unvalidated.

## Capabilities

### New Capabilities

- `sales-booking`: Sales Officer booking details and customer contact requirements. Introduced by the `so-booking-details` change; this delta adds the optional second phone number requirement.

### Modified Capabilities

None.

## Impact

- Booking validation in `src/lib/lead-schemas.ts` and `src/app/(app)/leads/so-actions.ts`.
- SO Book form field in `src/app/(app)/leads/[id]/so-lead-actions.tsx`.
- Existing nullable `bookingSecondPhone` column in `prisma/schema.prisma` already supports an empty value; display in `src/app/(app)/leads/[id]/page.tsx` already renders an em dash when empty. No migration required.
