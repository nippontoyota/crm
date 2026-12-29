# Proposal

## Why

The current Book action records only an Order ID and remarks, so it does not capture the customer and vehicle details needed to complete a booking. Model, suffix, and color options also need to reflect the admin-managed catalog so Sales Officers can select valid combinations.

## What Changes

- Replace the Order ID booking field with booking customer details, vehicle configuration, and a booking amount greater than zero.
- Capture customer name, Aadhaar-linked phone number, second phone number, address, model, required first suffix and color, optional second suffix and color, and amount collected.
- Update the lead's core customer name, primary phone number, and address to the values confirmed during booking.
- Let admins configure models, suffixes for each model, and colors for each suffix in Settings.
- Exclude the already selected first suffix and color from the optional second selections.
- On booking, reflect the final selected model and suffix in the lead's interested model and variant.
- Persist booking details and show them on the lead record and activity history.

## Capabilities

### New Capabilities

- `vehicle-catalog`: Admin-managed models, model suffixes, and suffix-specific colors for booking choices.
- `sales-booking`: Collect and persist complete Sales Officer booking details using configured vehicle options.

### Modified Capabilities

None.

## Impact

- Prisma schema and additive database migration for suffix colors and booking customer/contact/address/vehicle/color/amount data.
- Admin model settings pages and server actions under `src/app/(app)/settings/models` and `src/app/(app)/settings/actions.ts`.
- SO Book form in `src/app/(app)/leads/[id]/so-lead-actions.tsx`, validation in `src/lib/lead-schemas.ts`, and booking action in `src/app/(app)/leads/so-actions.ts`.
- Lead detail and booking activity display in `src/app/(app)/leads/[id]/page.tsx`.
