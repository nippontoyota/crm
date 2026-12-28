# Design

## Context

The `so-booking-details` change added a nullable `Lead.bookingSecondPhone` column and a "Second phone number" input on the SO Book form. The current `BookedSchema` requires a non-empty value, `markBooked` validates that it normalizes to 10 digits, and the form marks the field required. See `proposal.md` for motivation.

## Goals / Non-Goals

**Goals:**
- Allow bookings to be saved with no second phone number.
- Store a provided second phone number exactly as trimmed, with no format check or digit normalization.
- Keep the existing field visible so a user can add or clear a second phone number on an existing booking.

**Non-Goals:**
- Relaxing the required 10-digit validation on the Aadhaar-linked primary phone.
- Changing the database schema or adding a migration.
- Removing the second phone field from the form or the lead's booking detail display.

## Decisions

1. **Use `optionalString` in `BookedSchema`.** Replace `z.string().trim().min(1, ...).max(25)` with `optionalString(z.string().max(25))`, matching how `suffix2Id`, `color2Id`, and `remarks` are handled. An empty submission becomes `undefined` and is persisted as `null`, so the lead detail view's existing em-dash fallback applies. Alternative: keep a required schema field with a sentinel value, which would pollute stored data and break the "—" display.

2. **Skip phone normalization and validation for the second phone only.** Remove the `isValidPhone(normalizedSecondPhone)` check in `markBooked` and write `secondPhone ?? null` to `bookingSecondPhone`. Normalization would strip spaces, country codes, or non-digit notes from a value the user intentionally entered free-form. The primary Aadhaar-linked phone continues through `normalizePhone` and `isValidPhone`.

3. **Mark the form field as optional.** Remove the `required` prop from the "Second phone number" `Field` and label it "(optional)" to align with "Suffix 2 (optional)" and "Colour 2 (optional)". Keeping the input lets users edit or clear a previously saved number.

## Risks / Trade-offs

- [Free-form second phone values may be inconsistent or non-contactable] → Accepted trade-off: the field is informational only and is never used for lead matching, routing, or i-CROP push.
- [Clearing a previously saved second phone number] → Submitting an empty value maps to `null`, which the booking detail display already renders as "—".
- [Older bookings with a stored second phone number] → No schema change and no data cleanup; saved values remain visible and editable.

## Migration Plan

None. `bookingSecondPhone` is already nullable and the detail view already handles an empty value. Deploy validation and form changes together so the UI and server agree; rollback restores the previous required behavior without data loss for existing nullable rows.
