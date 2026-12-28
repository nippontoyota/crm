# Spec Delta

## Purpose

Allows administrators to review phone-matched Excel rows before creating leads and retain multiple source identities when a duplicate is accepted.

## ADDED Requirements

### Requirement: Duplicate upload rows are identified for review
The system SHALL identify uploaded rows whose normalized phone number matches an existing CRM lead or an earlier valid row in the same workbook, and SHALL show the matching lead or workbook row for comparison.

#### Scenario: Uploaded phone matches an existing lead
- **WHEN** an administrator previews a workbook row whose normalized phone matches a lead already in the CRM
- **THEN** the row appears in Duplicate review with the existing lead's identity and relevant lead details

#### Scenario: Workbook repeats a phone number
- **WHEN** a later valid workbook row has the same normalized phone as an earlier valid row in that workbook
- **THEN** the later row appears in Duplicate review and identifies the earlier workbook row as its match

### Requirement: Administrators decide each duplicate row before upload
The system SHALL require an explicit accept or reject decision for each detected duplicate workbook row before committing the upload.

#### Scenario: Administrator accepts a duplicate row
- **WHEN** the administrator accepts a duplicate row and commits the upload
- **THEN** the system creates that uploaded lead and records its duplicate relationship to the matching existing lead or earlier created workbook row

#### Scenario: Administrator rejects a duplicate row
- **WHEN** the administrator rejects a duplicate row and commits the upload
- **THEN** the system skips that uploaded row and leaves the matching lead unchanged

#### Scenario: Duplicate row has no decision
- **WHEN** the administrator attempts to commit while any detected duplicate row has no decision
- **THEN** the system creates no rows from that upload and requests a decision for every duplicate row

### Requirement: Duplicate matches are rechecked at commit
The system SHALL re-evaluate phone matches when committing an upload and SHALL NOT create any rows if a newly detected duplicate lacks an explicit decision.

#### Scenario: New matching lead appears after preview
- **WHEN** a phone match appears after preview and its workbook row has no decision
- **THEN** the system creates no rows from the upload and returns the refreshed duplicate review requirement

#### Scenario: Accepted rows are committed with rejected rows skipped
- **WHEN** all detected duplicates have decisions and the upload is committed
- **THEN** the system creates accepted duplicate rows and non-duplicate rows, skips rejected rows, and reports accepted and rejected counts

### Requirement: Accepted duplicate sources are accumulated
When an accepted duplicate has a source different from its match, the system SHALL retain both source labels on the matched lead and the accepted duplicate while keeping the primary source unchanged for routing.

#### Scenario: Accepted CRM match has another source
- **WHEN** an administrator accepts an uploaded row with the same phone and a different source from an existing lead
- **THEN** the existing lead and newly created duplicate retain the original primary source and record the uploaded source as an additional source

#### Scenario: Accepted workbook match has another source
- **WHEN** an administrator accepts a later workbook row whose phone matches an earlier row with a different source
- **THEN** the earlier created lead and newly created duplicate both retain the primary source and record the additional source

#### Scenario: Rejected duplicate has another source
- **WHEN** an administrator rejects an uploaded row whose source differs from its match
- **THEN** the system does not add the rejected source to any lead

### Requirement: Accepted duplicates record prior Lost or Retailed outcomes
When an accepted upload row matches a CRM lead that is Lost or Retailed, the system SHALL add a remark to the newly created lead's history identifying the matched lead and its prior outcome.

#### Scenario: Accepted row matches a Lost lead
- **WHEN** an administrator accepts a duplicate whose matching CRM lead is Lost
- **THEN** the newly created lead's history records that the matching lead was previously Lost

#### Scenario: Accepted row matches a Retailed lead
- **WHEN** an administrator accepts a duplicate whose matching CRM lead is Retailed
- **THEN** the newly created lead's history records that the matching lead was previously Retailed

#### Scenario: Rejected row matches a Lost or Retailed lead
- **WHEN** an administrator rejects a duplicate whose matching CRM lead is Lost or Retailed
- **THEN** no new lead or prior-outcome remark is created

### Requirement: Accepted duplicates notify assigned lead owners about repeat enquiries
When an accepted duplicate from a different source matches an existing CRM lead assigned to a Sales Officer and/or Team Leader, the system SHALL notify each assigned sales-side user. The existing CAC behavior SHALL remain: notify the assigned CAC when the matched lead is Pending. Each recipient SHALL see details of both leads.

#### Scenario: Accepted duplicate from another source matches a lead assigned to Sales Officer and Team Leader
- **WHEN** an administrator accepts an uploaded row with the same normalized phone and a different source from an existing CRM lead assigned to a Sales Officer and Team Leader
- **THEN** both assigned users receive a notification showing the existing lead and repeat enquiry details

#### Scenario: Accepted duplicate from another source matches a lead assigned to one sales-side owner
- **WHEN** an accepted duplicate matches a lead assigned to only a Sales Officer or only a Team Leader
- **THEN** the assigned user receives a notification showing both leads

#### Scenario: Accepted duplicate source was already recorded
- **WHEN** an accepted duplicate matches a CRM lead whose recorded source provenance already includes the uploaded source
- **THEN** the system does not create a Sales Officer or Team Leader repeat-enquiry notification for that match

#### Scenario: CAC notification applies to an assigned Pending lead
- **WHEN** an accepted duplicate matches a Pending lead assigned to a CAC
- **THEN** the assigned CAC receives a notification showing the existing lead and repeat enquiry details

#### Scenario: Pending lead has no CAC
- **WHEN** an accepted duplicate matches an unassigned Pending lead
- **THEN** the system creates no CAC notification

#### Scenario: Assigned user marks a notification
- **WHEN** an assigned CAC, Sales Officer, or Team Leader marks a repeat-enquiry notification
- **THEN** only that user's notification is removed and both lead records remain in the database

#### Scenario: Duplicate is rejected during upload review
- **WHEN** an administrator rejects a duplicate matching an assigned lead
- **THEN** the system creates no lead and no notification
