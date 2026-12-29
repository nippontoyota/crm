# Proposal

## Why

The CAC dashboard currently shows only six KPI numbers and no trend view, so CACs cannot see their used-car and month-to-date assigned volume or how Qualified, Lost, and Pending activity moves over days and months.

## What Changes

- Add two KPI cards to the CAC dashboard alongside the existing six:
  - **Used car (month)**: leads in the CAC's scope with `tradeIn = "Yes"` whose `qualifiedAt` falls in the current IST month to date.
  - **MTD assigned**: leads assigned to the CAC (`cacId = user.id`) whose `assignedAt` falls between the start of the current IST month and now.
- Keep the existing six KPI cards and their current definitions unchanged.
- Add a **status trend** chart card below the quick actions with a **Daily (MTD)** / **Monthly (12 months)** toggle and three series: Qualified, Lost, Pending.
- Count trend points from status-change events in `LeadActivity` (`QUALIFIED`, `LOST`, `PENDING`) scoped to the CAC's leads, bucketed in IST calendar days/months.
- Render a Chart.js line chart (`chart.js`), and let clicking a point open the leads behind that bucket.

## Capabilities

### New Capabilities

- `cac-dashboard-analytics`: CAC dashboard KPI numbers (including used-car and MTD assigned) and daily/monthly Qualified, Lost, and Pending status-change trend chart.

### Modified Capabilities

None (there are no existing main specs in this project).

## Impact

- `src/app/(app)/dashboard/cac-dashboard.tsx`: two new KPI cards and the trend chart section.
- `src/lib/lead-counts.ts`: cached counts for the two new KPIs and the status-change event series.
- `src/app/(app)/dashboard/lead-drill.tsx` (or a new chart component beside it): Chart.js line chart with the Daily/Monthly toggle and drill-down.
- Adds the `chart.js` npm dependency; no database, enum, or API changes.
