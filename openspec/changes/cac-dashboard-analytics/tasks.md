# Tasks

## 1. CAC analytics data layer

- [x] 1.1 Add cached KPI count helpers in `src/lib/lead-counts.ts` for Used car (month) (`tradeIn = "Yes"`, `qualifiedAt >= startOfMonthIST()`) and MTD assigned (`assignedAt >= startOfMonthIST()` and `<= now`), scoped by `cacId`, and verify `npx tsc --noEmit` passes.
- [x] 1.2 Add a cached, user-scoped `LeadActivity` query and pure IST bucketing helper in `src/lib/lead-counts.ts` that produces zero-filled daily (month-to-date) and monthly (trailing 12 months) Qualified/Lost/Pending event buckets plus deduplicated lead ids per bucket and drill lead details; verify with a pure bucketing test (including IST midnight and repeated transitions) in `tests/lead-counts.test.cjs` run with `node --import tsx --test --test-name-pattern="CAC status trend" tests/lead-counts.test.cjs` (skip DB-dependent tests if the isolated test database is not configured) and `npx tsc --noEmit`.

## 2. Status trend chart component

- [x] 2.1 Add a Chart.js line chart (`StatusTrendChart`) to `src/app/(app)/dashboard/lead-drill.tsx` with a Daily / Monthly toggle, three coloured series (Qualified, Lost, Pending), legend, hover values, and click-to-drill reusing `useDrill()` / `LeadsDrawer`; verify `npx tsc --noEmit` and `npm run lint` pass.

## 3. CAC dashboard integration

- [x] 3.1 Update `src/app/(app)/dashboard/cac-dashboard.tsx` to fetch the new KPI counts and trend data, render the two new KPI cards in a second compact row, and place the trend chart card between the quick-action bar and the list panel; verify `npx tsc --noEmit`, `npm run lint`, and a `npm run build` succeed.

## 4. Integration verification

- [x] 4.1 Load `/dashboard` as a CAC and verify all 8 KPI numbers, both Daily and Monthly chart views, hover values, drill-down into leads, and that a second CAC sees only their own data; verify no other role's dashboard changed.
