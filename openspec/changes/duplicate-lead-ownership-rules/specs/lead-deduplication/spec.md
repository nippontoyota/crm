# Spec Delta

## Purpose

Governs how phone-matched repeat enquiries are accepted, rejected, owned, and reported across manual lead creation, Excel uploads, and external lead intake.

## ADDED Requirements

### Requirement: Terminal statuses permit a new lead for the same phone
The system SHALL treat CAC `LOST`, Sales Officer `LOST`, Sales Officer `BOOKING_CANCELLED`, and Sales Officer `RETAILED` as terminal, and SHALL allow a lead to be added when every matching phone record is terminal. The system SHALL NOT treat `BOOKED`, `FOLLOW_UP`, `PENDING`, `QUALIFIED`, or `FRESH` as terminal.

#### Scenario: Matching leads are all terminal
- **WHEN** a user adds a lead whose normalized phone matches only leads in CAC `LOST`, Sales Officer `LOST`, Sales Officer `BOOKING_CANCELLED`, or Sales Officer `RETAILED`
- **THEN** the system creates the new lead and links it as a duplicate of the matching lead

#### Scenario: Matching lead has a cancelled booking
- **WHEN** a user adds a lead whose normalized phone matches only a lead with Sales Officer `BOOKING_CANCELLED`
- **THEN** the system creates the new lead and links it as a duplicate of the cancelled lead

#### Scenario: Matching lead has an active booking
- **WHEN** a user adds a lead whose normalized phone matches a lead with Sales Officer `BOOKED`
- **THEN** the system does not allow the add under the terminal-state exception

### Requirement: Same-branch Sales Officer duplicates are rejected
The system SHALL reject an add by a Sales Officer when the normalized phone matches an active lead assigned to a different Sales Officer in the same branch, and SHALL display "Same lead assigned to this SO".

#### Scenario: Another Sales Officer in the same branch owns the phone
- **WHEN** a Sales Officer in branch A adds a lead whose phone matches an active lead assigned to a different Sales Officer in branch A
- **THEN** the system rejects the add and shows "Same lead assigned to this SO"

#### Scenario: Sales Officer is in a different branch
- **WHEN** a Sales Officer in branch B adds a lead whose phone matches an active lead assigned in branch A
- **THEN** the system allows the add and links the new lead as a duplicate

### Requirement: SO/TL Walk-in duplicates are restricted
The system SHALL reject an SO or Team Leader Walk-in add whose normalized phone matches an active lead in the same branch, and SHALL allow it when the matching lead is terminal or belongs to another branch.

#### Scenario: Walk-in matches an active same-branch lead
- **WHEN** an SO or Team Leader adds a Walk-in lead whose phone matches an active lead in their branch
- **THEN** the system rejects the Walk-in add

#### Scenario: Walk-in matches a terminal same-branch lead
- **WHEN** an SO or Team Leader adds a Walk-in lead whose phone matches a `LOST`, `BOOKING_CANCELLED`, or `RETAILED` lead in their branch
- **THEN** the system allows the Walk-in add

#### Scenario: Walk-in matches a lead in another branch
- **WHEN** an SO or Team Leader adds a Walk-in lead whose phone matches an active lead in a different branch
- **THEN** the system allows the Walk-in add

### Requirement: Repeat enquiries notify assigned sales-side owners
On every repeat enquiry for an active lead, including an add that is rejected, the system SHALL notify each assigned Team Leader and Sales Officer with the existing lead and repeat enquiry details. The system SHALL NOT suppress these notifications because the source was already recorded.

#### Scenario: Repeat enquiry arrives through any add path
- **WHEN** a repeat enquiry matches an active lead assigned to a Team Leader and a Sales Officer through manual add, Excel upload, or API intake
- **THEN** both assigned users receive a notification showing the existing lead and the repeat enquiry

#### Scenario: Repeat enquiry uses an already-recorded source
- **WHEN** a repeat enquiry arrives from a source already recorded on the matching lead
- **THEN** the assigned sales-side users still receive a notification

#### Scenario: Repeat enquiry is rejected by a duplicate rule
- **WHEN** an add is rejected under the same-branch Sales Officer or Walk-in restriction
- **THEN** the assigned Team Leader and Sales Officer still receive a notification

### Requirement: Repeat enquiries notify the CAC of a Pending or Lost lead
On every repeat enquiry for a lead in CAC `PENDING` or CAC `LOST`, including an add that is rejected, the system SHALL notify the assigned CAC with the message "IT is marked as pending/not qualified but repeatedly making enquirey" and the existing lead and repeat enquiry details.

#### Scenario: Repeat enquiry matches a Pending lead
- **WHEN** a repeat enquiry matches a `PENDING` lead assigned to a CAC
- **THEN** that CAC receives a notification with the specified pending/not-qualified message

#### Scenario: Repeat enquiry matches a Not qualified lead
- **WHEN** a repeat enquiry matches a CAC `LOST` (not qualified) lead assigned to a CAC
- **THEN** that CAC receives a notification with the specified pending/not-qualified message

#### Scenario: Pending or Lost lead has no CAC
- **WHEN** a repeat enquiry matches a `PENDING` or `LOST` lead with no assigned CAC
- **THEN** no CAC notification is created

### Requirement: Qualifying CAC takes ownership of a previously Lost lead
The system SHALL transfer CAC ownership of an existing CAC `LOST` lead to a second CAC who qualifies the same phone, and SHALL still create the second CAC's qualified lead linked as a duplicate.

#### Scenario: Second CAC qualifies a phone Lost with the first CAC
- **WHEN** CAC2 qualifies a lead whose normalized phone matches a CAC `LOST` lead owned by CAC1
- **THEN** the system updates the existing lead's CAC ownership details to CAC2 and creates CAC2's qualified lead linked as a duplicate of the existing lead

### Requirement: Active CAC-qualified leads block other CACs and notify the first CAC
The system SHALL reject an add by a CAC when the normalized phone matches an active `QUALIFIED` lead owned by a different CAC, SHALL display "Already qualified to this CAC", and SHALL notify the first CAC even though no new lead is created.

#### Scenario: Second CAC adds a phone already qualified with the first CAC
- **WHEN** CAC2 adds a lead whose phone matches an active `QUALIFIED` lead owned by CAC1
- **THEN** the system rejects the submission, shows "Already qualified to this CAC", and creates a repeat-enquiry notification for CAC1
