# Spec Delta

## MODIFIED Requirements

### Requirement: Accepted duplicates notify assigned lead owners about repeat enquiries
When an accepted duplicate matches an existing CRM lead assigned to a Sales Officer and/or Team Leader, the system SHALL notify each assigned sales-side user regardless of whether the incoming source was already recorded. The system SHALL notify the assigned CAC with "IT is marked as pending/not qualified but repeatedly making enquirey" when the matched lead's CAC status is Pending or Lost. Each recipient SHALL see details of both leads, or of the existing lead and the repeat enquiry when the enquiry was rejected by a duplicate restriction.

#### Scenario: Accepted duplicate matches a lead assigned to Sales Officer and Team Leader
- **WHEN** an administrator accepts an uploaded row with the same normalized phone as an existing CRM lead assigned to a Sales Officer and Team Leader
- **THEN** both assigned users receive a notification showing the existing lead and repeat enquiry details

#### Scenario: Accepted duplicate matches a lead assigned to one sales-side owner
- **WHEN** an accepted duplicate matches a lead assigned to only a Sales Officer or only a Team Leader
- **THEN** the assigned user receives a notification showing both leads

#### Scenario: Accepted duplicate source was already recorded
- **WHEN** an accepted duplicate matches a CRM lead whose recorded source provenance already includes the uploaded source
- **THEN** the assigned Sales Officer and Team Leader still receive a repeat-enquiry notification

#### Scenario: CAC notification applies to an assigned Pending or Lost lead
- **WHEN** an accepted duplicate matches a `PENDING` or `LOST` lead assigned to a CAC
- **THEN** the assigned CAC receives a notification with the pending/not-qualified message and details of both leads

#### Scenario: Pending or Lost lead has no CAC
- **WHEN** an accepted duplicate matches an unassigned `PENDING` or `LOST` lead
- **THEN** the system creates no CAC notification

#### Scenario: Assigned user marks a notification
- **WHEN** an assigned CAC, Sales Officer, or Team Leader marks a repeat-enquiry notification
- **THEN** only that user's notification is removed and both lead records remain in the database

#### Scenario: Duplicate is rejected during upload review
- **WHEN** an administrator rejects a duplicate matching an assigned lead
- **THEN** the system creates no lead and no notification
