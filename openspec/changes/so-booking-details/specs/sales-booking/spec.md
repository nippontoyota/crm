# Spec Delta

## Purpose

Lets Sales Officers record the customer, vehicle, and payment details needed to complete a booking from a lead while keeping the lead's interested vehicle aligned with the final booking.

## ADDED Requirements

### Requirement: Sales Officers record complete booking details
The system SHALL collect the customer's name, Aadhaar-linked phone number, second phone number, address, vehicle selections, and booking amount when a Sales Officer marks a lead as Booked, then update the lead's core name, phone, and address to the confirmed booking values.

#### Scenario: Sales Officer submits a complete booking
- **WHEN** a Sales Officer submits valid booking details for a lead
- **THEN** the system stores the customer and booking details, updates the lead's name, phone, and address, and marks the lead Booked

#### Scenario: Booking does not require an Order ID
- **WHEN** a Sales Officer submits valid booking details without an Order ID
- **THEN** the system can save the booking

### Requirement: Booking vehicle selections use configured options
The system SHALL require a model, first suffix, and first color from the active catalog, and SHALL allow an optional second suffix and second color.

#### Scenario: Sales Officer selects the first suffix and color
- **WHEN** a Sales Officer selects a model and first suffix while booking
- **THEN** the color choices are limited to active colors configured under that suffix

#### Scenario: Sales Officer selects an optional second suffix and color
- **WHEN** a Sales Officer adds a second suffix and/or color
- **THEN** the options exclude the already selected first suffix and color, and the second color choices are limited to active colors configured under the second suffix

#### Scenario: Second suffix and color are omitted
- **WHEN** a Sales Officer leaves the optional second suffix and color unselected
- **THEN** the system saves the booking with only the first suffix and color

### Requirement: Booking amount must be positive
The system SHALL require a booking amount greater than zero and SHALL reject zero, negative, or invalid amounts.

#### Scenario: Positive amount is submitted
- **WHEN** a Sales Officer submits a booking amount greater than zero
- **THEN** the system accepts the amount

#### Scenario: Non-positive amount is submitted
- **WHEN** a Sales Officer submits an amount of zero or less
- **THEN** the system rejects the booking and asks for a positive amount

### Requirement: Final booking vehicle becomes the lead's interested vehicle
After a booking is saved, the system SHALL update the lead's interested model and variant to the model and first suffix selected in the booking.

#### Scenario: Booking changes the interested vehicle
- **WHEN** the model or first suffix selected for booking differs from the lead's current interested vehicle
- **THEN** the lead displays the final booked model and first suffix as its interested vehicle

### Requirement: Booking details remain visible
The system SHALL display the saved customer and vehicle details and booking amount on the lead record and record the booking action in lead activity history.

#### Scenario: User views a booked lead
- **WHEN** a user opens a booked lead
- **THEN** the saved booking details and amount are visible without an Order ID requirement
