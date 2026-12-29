# Design

## Context

The admin catalog already stores `CarModel` and model-scoped `Variant` records. Variants are displayed and selected as vehicle trims, while the SO Book action currently stores only `orderId`, `bookedAt`, and remarks. Lead qualification fields `modelId` and `variantId` represent the interested vehicle.

## Goals / Non-Goals

**Goals:**
- Reuse the existing model and variant catalog as the model and suffix hierarchy.
- Configure active colors beneath each suffix and load booking options from the database.
- Persist booking customer details, first and optional second suffix/color, and a positive booking amount.
- Update the lead's interested model and variant to the final model and first suffix selected at booking.
- Keep historical lead and booking data when catalog options are deactivated.

**Non-Goals:**
- Store an Order ID for new bookings.
- Add color or suffix configuration to non-booking lead forms.
- Delete historical models, suffixes, colors, or booking records.

## Decisions

1. **Use `Variant` as the suffix.** Existing `Variant` belongs to one `CarModel` and already has active/inactive state and lead references. Relabel its admin and booking UI as “Suffix” while retaining the schema model and existing records. This avoids parallel suffix and variant catalogs and keeps `Lead.variantId` usable for the final booked suffix.

2. **Add colors under suffixes.** Add an active `VariantColor` child model with a unique name per suffix. Admins add and deactivate colors alongside suffix management. Booking options query active model, suffix, and color records and revalidate the parent relationships on submit.

3. **Synchronize final customer data to the lead.** On a successful booking, update `Lead.name`, `Lead.phone`, and `Lead.address1` from the confirmed customer name, Aadhaar-linked phone, and address; clear stale `address2` and `address3`. Also retain the submitted name, Aadhaar-linked phone, and address in nullable booking fields as the booking snapshot. Store the second phone, amount, optional second suffix, and colors in booking fields. The first booked model and suffix update the existing `modelId` and `variantId` because those are the interested vehicle shown on the lead.

4. **Validate the optional second pair without duplicates.** Suffix 2 is optional and must differ from suffix 1. Color 2 is optional, must belong to suffix 2, and its option list omits the color already selected for color 1. If suffix 2 is empty, color 2 must also be empty.

5. **Require a positive amount.** Parse the amount as a decimal currency value greater than zero. Store it as PostgreSQL `Decimal(12,2)` to avoid floating point rounding. Remove Order ID from the form and new-booking action; retain the existing nullable database column and display fallback for historical bookings.

6. **Save booking atomically.** Validate that the selected model, suffixes, and colors are active and correctly related, then update the lead, booking fields, sales status, and activity in one transaction. Keep the existing Sales Officer authorization check.

7. **Show saved booking details on the lead.** Add a booking detail section to the lead page and include a concise vehicle and amount summary in the BOOKED activity.

## Risks / Trade-offs

- [Existing variants may have names or active state that differ from intended suffix configuration] → Reuse existing entries as suffixes and let admins add or deactivate them; historical lead references remain intact.
- [Admin deactivates an option after the form is opened] → Revalidate the catalog relationships at submit and return a field error without changing the lead.
- [Two color names match across different suffixes] → Exclude the selected first color by normalized color name in the second-color UI and repeat that check server-side.
- [Existing bookings have no new booking fields] → Keep the added fields nullable and continue rendering their historical booked status, timestamp, Order ID, and remarks when present.

## Migration Plan

Apply an additive migration for the suffix-color table and nullable booking fields before deploying the updated application. Do not drop `orderId` or alter existing lead contact fields. Rollback can remove the new booking form while keeping historical data; schema rollback should not drop populated booking fields without a separate data-retention decision.
