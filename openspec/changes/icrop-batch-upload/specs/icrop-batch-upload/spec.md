# Spec Delta

## Purpose

Defines batch i-CROP upload jobs grouped by Sales Officer so the automation can log in once per officer, upload that officer's leads, log out, and report results per lead.

## ADDED Requirements

### Requirement: Batch creation from admin upload
When an admin submits selected leads for i-CROP upload, the system SHALL create one batch job and queue each eligible lead under that batch with its own per-lead log identifier.

#### Scenario: Admin uploads leads from multiple Sales Officers
- **WHEN** an admin submits lead IDs spanning multiple Sales Officers
- **THEN** the system creates one batch id and queues one per-lead job record per eligible lead linked to that batch

#### Scenario: Ineligible leads are skipped
- **WHEN** a submitted lead is missing, already uploaded, has an ineligible status, or lacks an assigned Sales Officer with i-CROP credentials
- **THEN** the system reports that lead as failed in the enqueue response without blocking other eligible leads

### Requirement: Batch claim payload grouped by Sales Officer
An authorized worker claiming work SHALL receive one batch payload whose leads are grouped by Sales Officer (login identity), with SO login credentials and branch metadata on each group, and per-lead payload fields matching the i-CROP structure.

#### Scenario: Worker claims a queued batch
- **WHEN** an authorized worker claims work and a batch is queued
- **THEN** the response contains a top-level batch `jobId`, `date`, `timestamp`, and `groups` where each group has SO credentials and its leads, and each lead carries a per-lead `jobId` and `leadId` for result reporting

#### Scenario: Claim prevents double processing
- **WHEN** two workers claim concurrently
- **THEN** a claimed batch and its lead jobs are not returned to another worker until expired or retried

### Requirement: Per-lead result reporting
The system SHALL accept per-lead completion reports for leads in a batch and SHALL mark each lead uploaded only when its own report is SUCCESS.

#### Scenario: Partial batch success
- **WHEN** a worker reports SUCCESS for some leads and FAILED for others in the same batch
- **THEN** only SUCCESS leads get `icropFilledAt` set and FAILED leads remain eligible for retry
