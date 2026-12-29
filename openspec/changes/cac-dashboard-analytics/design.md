# Design

## Context

`src/app/(app)/dashboard/cac-dashboard.tsx` is rendered only for `role === "CAC"`. It currently runs six `countLeads` queries through `leadScope(user)` (`{ cacId: user.id }`) and renders a 6-column KPI row, quick-action links, and a `LeadsView` / `FollowUps` / `AddLead` / `Notifications` panel. `src/lib/dates.ts` defines all calendar boundaries in IST (UTC+05:30), and `src/lib/lead-counts.ts` uses `unstable_cache` with a 30-second revalidate and `["lead-counts"]` tag. `src/app/(app)/dashboard/lead-drill.tsx` already provides a client-side `DrillProvider`, `LeadsDrawer`, `useDrill`, and an SVG `PieChart` with drill-down. `chart.js` is added as the only new dependency and renders the status trend line chart.

Every CAC status action writes a `LeadActivity` row: `markQualified`, `markUsedCar`, and CAC `addLead` write `QUALIFIED`; `markPending` writes `PENDING`; `markLost` writes `LOST`. Lead columns `qualifiedAt` and `lastActionAt` only hold the latest timestamp, and there is no `pendingAt` column, so activities are the only complete event history.

See `proposal.md` for motivation and `specs/cac-dashboard-analytics/spec.md` for the behavior contract.

## Goals / Non-Goals

**Goals:**
- Add Used car (month) and MTD assigned numbers without changing the existing six KPI definitions.
- Show Qualified / Lost / Pending status-change trends in one chart with Daily (MTD) and Monthly (trailing 12 months) granularity.
- Keep all data scoped to the signed-in CAC and reuse the existing drill-down drawer and visual style.

**Non-Goals:**
- No schema, enum, or API changes; the only new npm dependency is `chart.js`.
- No changes to other dashboard roles or to `LeadsView` filtering.
- No click-through from the two new KPI cards to custom filtered lists (LeadsView has no `tradeIn` or `assignedAt` filter).

## Decisions

**1. `LeadActivity` as the single event source for trend points.**
Query `prisma.leadActivity.findMany` with `where: { lead: leadScope(user), type: { in: ["QUALIFIED", "LOST", "PENDING"] }, createdAt: { gte: twelveMonthsStart, lte: now } }`, selecting `id`, `leadId`, `type`, `createdAt`, and the minimal `lead` fields needed by `DrillLead`. One query supplies both granularities: daily buckets are the subset with `createdAt >= startOfMonthIST()`, and monthly buckets use the full 12-month window. Bucket in JS using `toDateInput(createdAt)` (IST date string) for day buckets and its `YYYY-MM` prefix for month buckets; zero-fill every bucket from the 1st of the current month through today and from 12 months ago through the current month. Reusing `LeadActivity` preserves repeated transitions and avoids special cases for Pending. Alternative considered: aggregate `qualifiedAt` / `lastActionAt` columns — rejected because Pending has no date column and later status changes overwrite the columns.

**2. Cached, user-scoped data access.**
Wrap the event query in `unstable_cache` in `src/lib/lead-counts.ts` with `user.id` in the cache key, `revalidate: 30`, and `tags: ["lead-counts"]`, matching `countLeads`. The two new KPI counts use `countLeads` with `AND: [scope, ...]`: `Used car (month)` = `{ tradeIn: "Yes", qualifiedAt: { gte: month } }`, `MTD assigned` = `{ assignedAt: { gte: month, lte: now } }`. Including `user.id` in the cache key is required so one CAC's activity data never leaks to another. Alternative considered: uncached per-request query — rejected for consistency with the rest of the dashboard.

**3. Hand-built SVG line chart in `lead-drill.tsx`.**
Add a `LineChart` (or `StatusTrendChart`) client component next to `PieChart` in `lead-drill.tsx`, reusing `useDrill()` and `DrillProvider` so clicking a point opens `LeadsDrawer` (or navigates straight to a single lead). State for the Daily / Monthly toggle lives inside this client component; the server passes both precomputed bucket structures plus a `drill: Record<number, DrillLead>` map built from the event leads. This avoids a new dependency and matches the existing chart's plain-SVG, dependency-free approach. Draw three coloured lines with point markers, x-axis labels (day number for Daily, `MMM` for Monthly), a legend, and `<title>` tooltips plus hover state for values. Alternative considered: adding a chart library — rejected to avoid bundle size and styling mismatch.

**4. Dashboard layout.**
Render the two new KPI cards in a second compact row directly under the existing 6-column row (same `card px-3 py-2` styling), followed by the quick-action bar, then the trend chart card, then the existing list panel. Keeping the existing row width unchanged avoids reflowing the six familiar cards.

## Risks / Trade-offs

- **Payload size for drill-down**: passing `DrillLead` details for every lead with an event in 12 months could grow for high-volume CACs → mitigate by selecting only `id`, `name`, `phone`, `status`, `soStatus`, `teamLeader`, `branch`, `lastActionAt` and reusing a compact `DrillLead` shape; only leads present in events are included.
- **Cached staleness**: up to 30 seconds before a new status change appears, matching existing KPI cards → acceptable and consistent with the current dashboard.
- **IST vs UTC bucket drift**: `createdAt` is stored as a UTC timestamp; bucketing with `toDateInput` keeps boundaries in IST → validate with a test around IST midnight if tests are added.
- **Duplicate activity rows**: a lead can produce multiple events in the same bucket; each event maps to its lead id, so drilling into a bucket may contain duplicate lead ids → deduplicate lead ids per bucket when passing to `LeadsDrawer`.

## Migration Plan

No schema or data migration. Deploy code, then load `/dashboard` as a CAC to verify the two new cards, both toggle states, and drill-down. Rollback by reverting the dashboard and helper changes.
