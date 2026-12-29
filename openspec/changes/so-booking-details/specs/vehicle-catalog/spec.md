# Spec Delta

## Purpose

Allows administrators to maintain the vehicle model, suffix, and suffix-specific color choices used when Sales Officers record bookings.

## ADDED Requirements

### Requirement: Admins manage models and suffixes
The system SHALL let administrators create and deactivate vehicle models and manage suffixes belonging to each model.

#### Scenario: Admin adds a suffix to a model
- **WHEN** an administrator adds a suffix to a vehicle model
- **THEN** that suffix is available only under the selected model for new bookings

#### Scenario: Admin deactivates a suffix
- **WHEN** an administrator deactivates a suffix
- **THEN** the suffix remains on historical bookings but is unavailable for new bookings

### Requirement: Admins manage colors under each suffix
The system SHALL let administrators create and deactivate colors for a specific model suffix.

#### Scenario: Admin adds a color to a suffix
- **WHEN** an administrator adds a color under a suffix
- **THEN** the color is available for bookings using that suffix and is unavailable under other suffixes unless separately configured there

#### Scenario: Admin deactivates a color
- **WHEN** an administrator deactivates a color
- **THEN** the color remains on historical bookings but is unavailable for new bookings

### Requirement: Booking choices follow active catalog configuration
The system SHALL offer active models, active suffixes for the selected model, and active colors for the selected suffix without hardcoded vehicle choices.

#### Scenario: Model selection filters suffix choices
- **WHEN** a Sales Officer selects a model while recording a booking
- **THEN** the suffix choices include only active suffixes configured under that model

#### Scenario: Suffix selection filters color choices
- **WHEN** a Sales Officer selects a suffix while recording a booking
- **THEN** the color choices include only active colors configured under that suffix
