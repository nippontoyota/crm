# Spec Delta

## Purpose

Lets a CAC qualify a used-car / replacement lead by collecting only the trade-in details, Team Leader handover, and follow-up fields, without requiring the rest of the qualified-lead form.

## ADDED Requirements

### Requirement: Active Used car action in the CAC lead action bar
The system SHALL render an active `Used car` button in `LeadActions` for ADMIN and the assigned CAC, regardless of the lead's current CAC status, and SHALL open a drawer titled `Used Car` when clicked.

#### Scenario: CAC opens the Used car drawer
- **WHEN** the assigned CAC clicks `Used car` on a lead detail page
- **THEN** the system opens the `Used Car` drawer showing the trade-in, handover, and follow-up fields

#### Scenario: Unauthorised user submits the Used car action
- **WHEN** a user other than ADMIN or the assigned CAC submits `markUsedCar`
- **THEN** the system rejects the submission and does not change the lead

### Requirement: Used car form fields and dependent selections
The Used car drawer SHALL collect Maker, Model, KM driven, Model Year, Ownership type, Branch, Team Leader, Lead category, Next follow-up date, and Remarks, reusing the option lists, dependent dropdowns, and required rules of qualified-lead collection, and SHALL pre-fill matching values already stored on the lead.

#### Scenario: Replacement trade-in field options
- **WHEN** the Used car drawer opens
- **THEN** Maker offers i-CROP maker labels, Model is disabled until a Maker is selected and then offers that Maker's i-CROP models (duplicate labels show their code), KM driven is an integer from 0 to 2,000,000, Model Year offers 1998 through the current year, and Ownership type is optional with `1st Owner`, `2nd Owner`, `3rd Owner`, `4th Owner or more`

#### Scenario: Selecting a Maker populates Models
- **WHEN** a user selects a Maker
- **THEN** the Model dropdown is enabled and offers the i-CROP models for that Maker, and changing the Maker clears the selected Model

#### Scenario: Selecting a Branch populates Team Leaders
- **WHEN** a user selects a Branch
- **THEN** the Team Leader dropdown is enabled and offers only active Team Leaders in that Branch labelled `Name · <count> leads MTD`, and changing the Branch clears the selected Team Leader

#### Scenario: Follow-up field options
- **WHEN** the Used car drawer opens
- **THEN** Lead category offers `Hot`, `Warm`, `Cold`, Next follow-up date is required and must be today IST or later, and Remarks is optional

#### Scenario: Validation rejects missing or invalid entries
- **WHEN** a user submits without a required field, with an invalid Maker/Model pair, a Model Year outside 1998–the current year, KM driven outside 0–2,000,000, a Team Leader who is inactive or outside the chosen Branch, or a follow-up date before today IST
- **THEN** the system rejects the submission and shows a field error on each offending field

### Requirement: Used car submission qualifies and hands over the lead
On valid submission, the system SHALL store `tradeIn = "Yes"`, the five trade-in fields, `branchId`, `teamLeaderId`, `leadCategory`, `nextFollowUpAt`, and `lastRemarks`; set `status = QUALIFIED`, `qualifiedAt`, and `lastActionAt`; clear `pendingReason`, `lostReason`, and `lostDetail`; and write a `QUALIFIED` activity naming the Team Leader and marking the used-car flow. Other qualified-lead fields SHALL NOT be required or overwritten.

#### Scenario: CAC qualifies a used-car lead
- **WHEN** the assigned CAC submits valid Used car details
- **THEN** the lead becomes `QUALIFIED` with the trade-in, handover, and follow-up values saved and a `QUALIFIED` activity recorded

#### Scenario: Team Leader changes on a previously qualified lead
- **WHEN** the submitted Team Leader differs from the lead's current Team Leader
- **THEN** the system clears `salesOfficerId` and the SO stage fields and records the Team Leader assignment in the activity

#### Scenario: Qualified button remains hidden after qualification
- **WHEN** a lead is already `QUALIFIED`
- **THEN** the `Used car` button remains available while the `Qualified` button is hidden, and submitting Used car still updates the trade-in, handover, and follow-up fields
