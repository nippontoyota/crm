# Spec Delta

## Purpose

Lets the assigned Sales Officer cancel an active booking when the customer withdraws, capturing a cancellation reason and optional free-text detail while freeing the phone for a new enquiry.

## ADDED Requirements

### Requirement: Cancel Booking action for booked leads
The system SHALL replace the `Booked` action button with `Cancel Booking` on the lead detail page whenever the lead's `soStatus` is `BOOKED`, and SHALL make it available only to the Sales Officer assigned to that lead.

#### Scenario: Assigned Sales Officer views a booked lead
- **WHEN** the lead's assigned Sales Officer opens a lead in `BOOKED` status
- **THEN** the action bar shows `Cancel Booking` instead of `Booked`

#### Scenario: Lead is not booked
- **WHEN** a Sales Officer views a lead whose `soStatus` is not `BOOKED`
- **THEN** the `Booked` button is shown and `Cancel Booking` is not shown

#### Scenario: Another user attempts to cancel
- **WHEN** an ADMIN or a different Sales Officer submits the cancel-booking action
- **THEN** the system rejects it as unauthorised and does not change the lead

### Requirement: Cancellation reason dropdown and Other remark
The `Cancel Booking` drawer SHALL present a required reason dropdown with `Customer Changed Mind`, `Finance Rejected`, `Lost to Competition`, `Lost to Co-dealer`, `Price / Discount Issue`, `Delivery Delay`, `Vehicle Not Available`, and `Other`. When `Other` is selected, a Remarks textarea SHALL appear and SHALL be required on both client and server.

#### Scenario: Cancellation with a listed reason
- **WHEN** a Sales Officer selects a reason other than `Other` and submits
- **THEN** the booking is cancelled without requiring remarks

#### Scenario: Cancellation with Other
- **WHEN** a Sales Officer selects `Other`
- **THEN** a Remarks box appears, and submitting without remarks is rejected with a field error on Remarks

### Requirement: Booking cancellation state and history
On valid submission, the system SHALL set `soStatus` to `BOOKING_CANCELLED`, store the reason and any remarks, clear `bookedAt` and all booking detail fields, and record a `BOOKING_CANCELLED` activity entry. The booking-details card and `Cancel Booking` button SHALL no longer be shown. The cancelled lead SHALL remain visible in the Sales Officer's Lost list and count.

#### Scenario: Customer withdraws a booking
- **WHEN** the assigned Sales Officer submits a valid cancellation reason (and remarks when required)
- **THEN** `soStatus` becomes `BOOKING_CANCELLED`, booking details are cleared, and a `BOOKING_CANCELLED` activity with the reason and remarks is recorded

#### Scenario: Cancelled lead appears in sales lists
- **WHEN** the Sales Officer views the Lost section or status-filtered leads
- **THEN** the `BOOKING_CANCELLED` lead appears with a "Booking Cancelled" badge and has no next follow-up date

#### Scenario: Cancelling a second time
- **WHEN** a request to cancel booking is submitted for a lead no longer in `BOOKED` status
- **THEN** the system rejects it without changing the lead
