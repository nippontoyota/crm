# Spec Delta

## Purpose

Lets Sales Officers record the customer, vehicle, and payment details needed to complete a booking from a lead while keeping the lead's interested vehicle aligned with the final booking.

## ADDED Requirements

### Requirement: Second phone number is optional and unvalidated
The system SHALL allow a Sales Officer to save a booking without a second phone number, and SHALL NOT apply phone-format validation to a second phone number when one is provided.

#### Scenario: Second phone number is omitted
- **WHEN** a Sales Officer submits valid booking details with the second phone number left blank
- **THEN** the system saves the booking without a second phone number and marks the lead Booked

#### Scenario: Second phone number is provided in any format
- **WHEN** a Sales Officer submits valid booking details with a non-blank second phone number
- **THEN** the system stores the trimmed value without rejecting it for failing a 10-digit phone format check
