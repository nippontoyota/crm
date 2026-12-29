# Spec Delta

## Purpose

Gives CAC users an eight-number summary of their lead workload and a daily/monthly trend of Qualified, Lost, and Pending status changes on the CAC dashboard.

## ADDED Requirements

### Requirement: CAC dashboard keeps its six existing KPI definitions
The CAC dashboard SHALL display Fresh, Due today, Overdue, Pending, Qualified (month), and Lost (month) with their existing definitions and IST day boundaries, scoped to leads owned by the signed-in CAC.

#### Scenario: Existing KPI counts remain unchanged
- **WHEN** a CAC opens the dashboard
- **THEN** Fresh counts `status = FRESH`, Due today and Overdue count `status in [PENDING, QUALIFIED]` by `nextFollowUpAt` today or before today, Pending counts `status = PENDING`, Qualified (month) counts `status = QUALIFIED` with `qualifiedAt` on or after the first of the current IST month, and Lost (month) counts `status = LOST` with `lastActionAt` on or after the first of the current IST month

### Requirement: Used car (month) KPI
The CAC dashboard SHALL display a "Used car (month)" number counting leads in the CAC's scope with `tradeIn = "Yes"` and `qualifiedAt` on or after the start of the current IST month, regardless of whether the lead was qualified through the full Qualified form or the Used Car flow.

#### Scenario: Used-car leads from both flows are counted
- **WHEN** a CAC has one lead qualified as Replacement through the full form and one submitted through the Used Car drawer, both with `tradeIn = "Yes"` and `qualifiedAt` this month
- **THEN** the Used car (month) number is 2

#### Scenario: Previous-month used-car leads are excluded
- **WHEN** a lead with `tradeIn = "Yes"` has `qualifiedAt` in the previous IST month
- **THEN** it is not counted in Used car (month)

### Requirement: MTD assigned KPI
The CAC dashboard SHALL display an "MTD assigned" number counting leads assigned to the signed-in CAC (`cacId = user.id`) with `assignedAt` from the first instant of the current IST month up to the current time.

#### Scenario: Leads assigned this month are counted
- **WHEN** three leads were assigned to the CAC since midnight IST on the first of the current month, including one assigned today
- **THEN** the MTD assigned number is 3

#### Scenario: Leads assigned last month are excluded
- **WHEN** a lead was assigned to the CAC in the previous IST month
- **THEN** it is not counted in MTD assigned

### Requirement: Status-change trend data
The dashboard SHALL compute Qualified, Lost, and Pending trend points from status-change events (`QUALIFIED`, `LOST`, `PENDING` activities) on leads in the CAC's scope, bucketed by IST calendar day for the Daily (month-to-date) view and by IST calendar month for the Monthly (trailing 12 months including the current month) view, with zero-filled buckets and no events after the current time.

#### Scenario: Daily view covers the current month to date
- **WHEN** a CAC selects Daily on the 10th of the month
- **THEN** the chart has one bucket for each day from the 1st through the 10th, each showing the number of Qualified, Lost, and Pending events recorded on that IST day

#### Scenario: Monthly view covers twelve months
- **WHEN** a CAC selects Monthly
- **THEN** the chart has twelve month buckets ending with the current month, each showing the number of Qualified, Lost, and Pending events recorded in that IST month, including months with zero events

#### Scenario: Repeated transitions are counted as separate events
- **WHEN** a lead becomes Pending, then Qualified, then Pending again within the same day
- **THEN** that day's Pending count increases by 2 and its Qualified count increases by 1

### Requirement: Trend chart presentation and drill-down
The CAC dashboard SHALL render a single Chart.js line chart with a Daily / Monthly toggle, three labelled series for Qualified, Lost, and Pending, per-bucket values on hover, and a click action on a data point that shows the leads behind that bucket.

#### Scenario: Switching between Daily and Monthly
- **WHEN** a CAC toggles between Daily and Monthly
- **THEN** the same three series re-bucket to the selected granularity without leaving the dashboard or changing the KPI numbers

#### Scenario: Clicking a trend point
- **WHEN** a CAC clicks a point on a series for a given day or month
- **THEN** the system opens the leads whose status-change events produced that point, or navigates directly to the lead when there is only one

### Requirement: CAC-only scoping
All KPI numbers and trend points SHALL be restricted to leads where `cacId` equals the signed-in user's id; other dashboard roles SHALL keep their existing views unchanged.

#### Scenario: Another CAC's leads are excluded
- **WHEN** two CACs each have qualified, lost, and pending leads on the same day
- **THEN** each CAC sees only their own KPI numbers, chart values, and drill-down leads
