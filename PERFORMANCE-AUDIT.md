# Nippon CRM performance audit and repair plan

24 December 2026 · Local working tree based on `7433398` with uncommitted changes · Next.js 15.5.29, Prisma 6.19.3, PostgreSQL 16

## Decision summary

**Start with database round trips on common screens and the amount of data sent by team dashboards.** Small pages can be slow when the application waits on remote reads. Large reports have an additional problem even when PostgreSQL runs on the same machine.

| Order | Finding | Evidence | First change | Measure success |
|---|---|---|---|---|
| 1 | Remote reads and pool waits affect many screens | Prior remote reads took 232–239 ms each. User logs include P2024, P1017 and connection failures. | Trace the deployed app and reduce repeated count queries. | Separate connection wait, query duration, rendering and transfer. Compare p50 and p95 by role. |
| 2 | Team dashboards ship all matching leads | At 5,000 leads, TL returned 1,460 KiB and SM returned 1,522 KiB. | Return aggregates first. Load identified leads only when a report cell is opened. | Initial HTML under 200 KiB on the same fixture, with identical report totals. |
| 3 | Search and priority sorting make several trips to the database | Repeated SO search used six reads versus two for the warm unfiltered list. | Rank and page the scoped results in one database query. | At most three reads including authentication for this search fixture. |
| 4 | History grows without a limit | One SO lead grew from 36 to 575 KiB after adding 500 activities. | Fetch recent activity and open issues first. Page older records. | Initial detail response under 100 KiB on this fixture. |
| 5 | Uploads and bulk assignment hold database connections | An assigned 5,000-row import can issue 15,000 sequential create operations inside one transaction. | Stage, batch and process imports with bounded concurrency. | No missing or duplicate activities, no interactive pool timeouts during an import. |

The thresholds above are proposed acceptance criteria. This audit changes documentation only. Production response times and the exact cause of the reported multi-minute stalls remain unverified.

## What was measured

- Compared the current source with an isolated production build, then ran the compiled app with a private local PostgreSQL instance, a five-connection application pool and synthetic accounts for all six roles. No production records were modified.
- Ran 31 route and dataset combinations, four sequential authenticated full-document GETs each. The first request is the first observation for that combination. The next three provide the warm median. The app started with an empty test data cache, but later routes can reuse earlier cache entries. The first TL request includes server startup effects.
- Counted SELECT and WITH statement executions in the isolated PostgreSQL logs during each request. Counts include the session user lookup. Parallel statements can overlap. Multiplying query counts by a network timing would overstate some delays.
- Timing runs from starting the local HTTP request to consuming the response. KiB means decoded HTML including embedded React data, excluding JS, CSS, images and fonts. Browser paint, hydration, Vercel cold starts and production load require separate measurement.
- One branch, one main team and a mix of Fresh, Follow-up, Lost, Booked and Retailed SO records. The team grew from 100 to 1,000 to 5,000 assigned leads. Another officer had three leads. Admin and setup screens used small reference tables. Lists were tested at 1,000 team leads unless indicated. The last 5,000-lead SO request used the all-time date filter.
- Local numerical results below are reproducible test observations, not a production SLA. Login, data-changing actions, integrations and supporting routes were reviewed in so
| Sales Manager | Dashboard, 100 | 6 / 6 | 21 | 91 |
| Team Leader | Dashboard, 1000 | 6 / 6 | 43 | 333 |urce. Their end-to-end production latency was not measured.

### Growth tests

| Screen | Dataset | First / repeat reads | Warm median ms | HTML KiB |
|---|---:|---:|---:|---:|
| Team Leader | Dashboard, 100 | 6 / 6 | 26 | 87 |
| Sales Manager | Dashboard, 1000 | 6 / 6 | 42 | 346 |
| SO | Lead with 0 activities | 2 / 2 | 12 | 36 |
| SO | All Leads, 1,000 assigned | 6 / 2 | 13 | 67 |
| SO | Same lead with 500 activities | 2 / 2 | 60 | 575 |
| Team Leader | Dashboard, 5000 | 6 / 6 | 168 | 1460 |
| Sales Manager | Dashboard, 5000 | 6 / 6 | 169 | 1522 |
| SO | All Leads, 5,000 assigned | 7 / 2 | 17 | 67 |

### Route measurements

| Role | URL | First / repeat reads | Warm median ms | HTML KiB |
|---|---|---:|---:|---:|
| SO (3 leads) | `/dashboard` | 3 / 2 | 11 | 27 |
| SO | `/dashboard` | 6 / 2 | 15 | 66 |
| CAC | `/dashboard` | 8 / 2 | 15 | 53 |
| Admin | `/dashboard` | 11 / 1 | 10 | 40 |
| Marketing Agent | `/dashboard` | 5 / 5 | 10 | 28 |
| Admin | `/leads` | 5 / 3 | 17 | 60 |
| Admin | `/leads/follow-ups` | 8 / 2 | 18 | 59 |
| Admin | `/leads/fresh` | 2 / 2 | 15 | 57 |
| Admin | `/leads/new` | 3 / 1 | 10 | 27 |
| Admin | `/leads/upload` | 2 / 2 | 8 | 30 |
| Admin | `/users` | 4 / 4 | 11 | 58 |
| Admin | `/settings/models` | 2 / 2 | 8 | 26 |
| Admin | `/settings/branches` | 3 / 3 | 8 | 29 |
| Admin | `/settings/api-keys` | 2 / 2 | 10 | 30 |
| SO | `/leads/[id]` | 2 / 2 | 12 | 36 |
| Admin | `/leads/[id]` | 2 / 2 | 13 | 50 |
| CAC | `/leads/[id]` | 2 / 2 | 13 | 36 |
| Team Leader | `/leads` | 5 / 2 | 16 | 47 |
| Sales Manager | `/leads` | 3 / 2 | 15 | 47 |
| Marketing Agent | `/leads` | 7 / 6 | 15 | 55 |
| CAC | `/dashboard?view=followups` | 8 / 2 | 14 | 56 |
| SO | `/dashboard?view=all` | 6 / 2 | 13 | 67 |
| SO | `/dashboard?view=all&q=Sample` | 6 / 6 | 15 | 67 |

### Interpreting the difference between localhost and the live CRM

Earlier read-only checks from the development machine to Supabase measured 232–235 ms for a user lookup, 233–239 ms for a lead count and 519–524 ms for a three-row query with relations. That last check preceded the joined detail change. A later live detail timing check did not complete. The joined detail test used a synthetic lead and reduced the data and assignment-name portion from eight statements to one. A normal authenticated page still performed two reads in this benchmark.

The direct development-machine path and the deployed application path are different. [vercel.json](vercel.json) requests `bom1`. The configured pooler hostname identifies `ap-south-1`. Verify the deployed commit, actual function region, project endpoint, pool mode and connection metrics before changing providers or regions. The repository README still mentions SQLite. [The Prisma schema](prisma/schema.prisma) uses PostgreSQL.

## Repair sequence

### 1. Instrument the shared request path and stabilize database access

**Files** — [middleware](src/middleware.ts), [session check](src/lib/auth.ts), [database client](src/lib/db.ts), [read retry](src/lib/db-read.ts), [app layout](src/app/(app)/layout.tsx), [login](src/app/login/actions.ts).

- Record route template, role, deployment region, request ID, cold/warm state, cache hit, result count, time waiting for authentication and data, server rendering and response size. Capture browser click-to-content time, TTFB, LCP and INP separately. Do not store names, phone numbers, form contents, search strings, SQL parameters, cookies or tokens.
- In staging compare an authenticated minimal page, an indexed single-row lookup and each affected route. Compare PostgreSQL execution time against elapsed application query time. If the database executes quickly but the caller waits, investigate the pooler, network, DNS, connection setup and concurrency before adding indexes.
- Keep the request-level React cache for user checks. Middleware verifies the cookie and the server checks the active account. Keep role and reassignment checks live. Avoid a shared cache of authenticated page HTML.
- The local URL limits each Prisma client to five connections. Current fallback timeouts are 10 seconds to connect, 15 seconds for the socket and 20 seconds waiting for the pool. The earlier P2024 trace used a 10-second pool timeout. Verify deployed values independently. Compare simultaneous instances × pools with actual available database capacity. Do not increase limits or wait times as the first fix.
- The current read retry is limited to one extra attempt for selected connection failures on login/session reads. Instrument retry rates and cap total request time. Never blindly retry a write. Correlate the reported 95–325 second requests with database incident times, deployment logs and browser cancellations. A timeout message alone cannot establish their full cause.
- Measure production builds separately from `next dev`. The supplied development logs include compilation and refreshes. The local build reported 102 kB shared first-load JS, 130 kB for dashboard and 123 kB for lead detail. These sizes exclude the HTML measured above.

**Acceptance** — Collect at least 30 warm navigations per critical role and route, plus separate cold observations. Repeat under 1, 5 and 10 concurrent staging sessions. Record p50/p95 and pool errors. Initial targets are warm p95 TTFB below 800 ms and no pool timeouts during the agreed test load.

### 2. Reduce repeated counts and narrow cache invalidation

**Files** — [Admin](src/app/(app)/dashboard/page.tsx), [CAC](src/app/(app)/dashboard/cac-dashboard.tsx), [agent statistics](src/app/(app)/leads/agent-stats.tsx), [counts](src/lib/lead-counts.ts), [follow-up tabs](src/lib/follow-up-tabs.ts), [lead filters](src/app/(app)/leads/leads-view.tsx).

1. Consolidate the Admin sidebar and dashboard totals into a single request-memoized aggregate. The first Admin dashboard performed 11 reads and a repeat performed one. Preserve the distinct meanings of due today and overdue.
2. Replace the CAC dashboard's six separate metric counts with a scoped aggregate. Skip dashboard-only work when the Add Lead form is the sole content. Replace the four uncached Marketing Agent counts with one aggregate scoped by creator.
3. Compute the six follow-up tab counts together using conditional aggregates over one filtered set. Apply access, source, category, CAC and search filters first. Use IST midnight and an exclusive next-day boundary. Verify that today's Qualified and Pending totals sum to today's total.
4. Split the 30-second `lead-counts` tag by metric and audience. Lead actions, intake and i-CROP callbacks currently invalidate the global tag. A single update can force unrelated officers and Admin to refetch. Invalidate the old and new owners, their teams and applicable branch totals after commit. Preserve a fallback for bulk operations.
5. Separate relatively stable model, branch and active-user options from live Team Leader MTD counts. [Qualification options](src/lib/lead-form-options.ts) currently also depend on `lead-counts`. Keep role, branch, date and filter scope in every cache key. Avoid caching free-text searches or customer data globally.

**Acceptance** — For the synthetic fixture, target at most three first-request reads for the Admin dashboard and four for CAC and Marketing Agent dashboards. Change a lead, switch roles and verify counts, ownership and flags. A write in one branch should leave unrelated branch metrics warm.

### 3. Bound Team Leader and Sales Manager reports

**Files** — [team dashboard](src/app/(app)/dashboard/team-dashboard.tsx), [drill-down drawer](src/app/(app)/dashboard/lead-drill.tsx), [flag log](src/app/(app)/leads/flag-log.tsx).

The team dashboard reads the entire assigned lead set, builds ID arrays for several breakdowns and serializes a map of contact details to the browser before any drill-down opens. Some trade-in and lost-reason loops copy a growing array for each lead. A large single bucket can therefore incur quadratic copying. The SM also loads all historical flags, even when the closed list is collapsed.

- First replace repeated array spreads in loops with append operations. This reduces CPU and allocations while preserving results.
- Move enquiry, test-drive, booking, retail, trade-in and lost-reason grouping to scoped database aggregates. Preserve the current definition that retailed leads can also count toward bookings. Keep unassigned leads in the separate To assign total.
- Send group identifiers and counts to the initial page. Fetch 20 rows only when a drawer opens. Accept validated filter values and reconstruct the authorized scope on the server. Never treat IDs provided by a client as permission.
- Load the open flag count and a short page of open flags. Fetch closed history only when requested. Keep remark, author, resolution and timestamp accessible. Load independent sections with Suspense so reports do not block the first actionable content.

**Acceptance** — Compare 100, 1,000 and 5,000 leads with the same officer count. Target under 200 KiB initial HTML at 5,000 and less than 25% growth from 1,000 to 5,000. Confirm drill-down counts match every card, including inactive officers and unassigned leads.

### 4. Preserve fast filtering and fix large-list queries

**Files** — [SO dashboard](src/app/(app)/dashboard/so-dashboard.tsx), [local filtering](src/app/(app)/dashboard/local-sales-list.tsx), [client rules](src/lib/sales-list.ts), [priority logic](src/lib/team-lead-order.ts), [list query](src/app/(app)/leads/leads-view.tsx), [table](src/app/(app)/leads/leads-table.tsx).

- Preserve the existing 20-row pages. Up to 50 assigned leads can be filtered in browser memory. The server checks the officer and reads at most 51 to detect overflow. The previous three-lead Chrome test recorded zero dashboard requests for filter, Back, Fresh and Follow-ups. A focus or interaction after 60 seconds can refresh the snapshot. Keep snapshots confined to the authorized session.
- For larger sets, SO search can run four group counts followed by one or more row queries. Team Leaders use three groups. Replace the count-then-slice sequence with one parameterized query ranking authorized matching IDs using `CASE`, deterministic dates and ID tie-breakers. Include the total via a window count or a separate aggregate for empty pages. Keep the existing scoped Prisma projection if a second query is simpler. Recheck scope when fetching those IDs.
- Preserve SO priority, TL overdue/unassigned ordering, Admin CAC-unassigned priority and follow-up chronology. Test 19/20/21 and 49/50/51 leads, exact ties, empty filters, reassignments, all-time ranges and IST boundaries. Keep cursor pagination for deep next/previous traversal only if page-number requirements can still be met.
- Preserve current non-prefetching row links. Avoid issuing lead-detail requests for every visible row. Reset selection when filters or pages change. Verify that only visible, authorized IDs can be assigned.
- For search, route exact lead numbers to indexed ID lookup, normalize phone input, and measure substring queries. Assess indexed prefix matching or PostgreSQL trigram indexes only if the plan and search semantics justify them.

### 5. Keep detail and forms responsive

**Files** — [lead detail query](src/lib/lead-detail.ts), [detail screen](src/app/(app)/leads/[id]/page.tsx), [new lead](src/app/(app)/leads/new/page.tsx), [qualification](src/app/(app)/leads/qualified-fields.tsx).

- Keep the joined relation query, existing loading state, parallel option reads and assignment-name reuse. Limit the initial history to 20 events and the latest i-CROP attempt plus current flag. Use separate, scoped pages for older events, closed flags and prior automation attempts. Tie-break equal timestamps by ID.
- Defer qualification options until the user can actually open Qualified. The existing detail page can request them even when Qualified is hidden. Admin and marketing Add Lead need model choices but do not use the full handover form. Avoid sending the entire branch/team tree for these roles.
- If repeated visits remain slow, measure history payload, authentication and assignment lookup separately. Keep lead access live. Never reuse an old officer's snapshot after reassignment. Check that closing a flag and receiving an i-CROP callback update open screens.
- Address collection is disabled. Keep the state query and cascading geo requests off until enabled. When enabled, cancel superseded requests, ignore stale responses and cache static dropdown data by parent ID.

### 6. Shorten write transactions and protect interactive reads

**Files** — [creation and round robin](src/lib/leads.ts), [assignment and Excel upload](src/app/(app)/leads/actions.ts), [SO actions](src/app/(app)/leads/so-actions.ts), [flag actions](src/app/(app)/leads/flag-actions.ts).

- The upload action reads a workbook of up to 10 MB, validates up to 5,000 rows and then calls sequential lead and activity inserts. A single assigned row needs a lead, creation event and assignment event. The upload summary is created before the batch finishes. The same round-robin helper updates CAC timestamps before the lead transaction.
- Give each upload a durable job ID and processing state. Stage normalized rows, bulk insert in measured chunks starting at 100–250, and bulk insert history using a stable row-to-lead mapping. Keep intra-file duplicate chains and round-robin order. Commit progress and assignment state consistently. Set final counts from committed rows and make retries idempotent.
- Replace bulk assignment's two statements per lead with a scoped set update plus batched activity inserts. Keep lead changes and their history atomic. Validate that two simultaneous imports preserve assignment fairness.
- Bound worker concurrency separately from interactive traffic. Test 100, 1,000 and 5,000 rows while users open leads. Record elapsed time, peak memory, longest transaction, pool wait and duplicate counts. Never use the production CRM for load generation.

### 7. Remaining routes and API checks

| Area | Finding and next action |
|---|---|
| Root, login, logout and navigation | Root redirects to dashboard. Trace redirects, authentication, bcrypt and last-login write separately. Keep credential checks intact. Verify logout clears session state and stale dashboard snapshots. |
| Users | [Users page](src/app/(app)/users/page.tsx) fetches all matches and two lookup lists. Use explicit column selection, stable 20–50 row paging, server search and cached branch/leader choices. Exclude password hashes from list queries. |
| Branches, Models, API Keys | [Settings](src/app/(app)/settings) loads complete lists and related counts. Page large catalogs, load variants on expansion when justified and select only displayed key metadata. Small test catalogs cannot predict large-catalog latency. |
| Upload list and template | The upload list already limits history to ten. Profile workbook generation in [template route](src/app/api/leads/template/route.ts). Cache the generated template bytes by version behind the existing Admin check if generation is significant. |
| External intake | [Lead intake](src/app/api/leads/route.ts) checks the key, resolves model, assigns, writes history, updates last-used and reads back the lead. Return required fields from the committed write. Measure duplicate handling and round-robin contention. Keep revoked keys ineffective. |
| i-CROP | [Worker jobs](src/lib/icrop-jobs.ts) claim via a transaction and SKIP LOCKED. Monitor empty polls, oldest waiting job, claim duration and callback latency. Back off when empty. Never cache claims or webhook outcomes. Preserve idempotency and the retired acknowledgement endpoint's 410 response. |
| Geography | [Cities, districts and locations](src/app/api/geo) authenticate and query by parent. Measure only when the UI is enabled. Test changes of parent selection and invalid IDs. |

## Database investigation before adding indexes

Inspect actual deployed indexes and query plans. [Prisma](prisma/schema.prisma) already declares indexes for CAC/status, SO/status, Team Leader, SO follow-up, phone, CAC follow-up, history, i-CROP logs and flags. A missing declaration alone does not prove an index will help.

| Query family | Candidate index to test in staging |
|---|---|
| Assigned date range for an SO | `Lead(salesOfficerId, soAssignedAt, id)` |
| Open SO follow-ups | `Lead(salesOfficerId, soNextFollowUpAt, id)` restricted to FOLLOW_UP |
| CAC due lists | `Lead(cacId, nextFollowUpAt, id)` restricted to PENDING or QUALIFIED |
| Team Leader waiting for handover | `Lead(teamLeaderId, createdAt, id)` restricted to null salesOfficerId |
| Branch and creator lists | Test `Lead(branchId, id)` and `Lead(createdById, id)` independently |
| Admin unassigned queue | `Lead(id)` restricted to null cacId |

Use representative read-only queries with `EXPLAIN (ANALYZE, BUFFERS)` on a staging copy. Compare plans, rows visited, sort spills, buffer reads and write overhead. Keep only proven indexes, check duplicates, and prepare a rollback for each migration. Do not apply the entire list together.

## Verification and release checklist

1. Record the deployed commit, build mode, region and pool settings. Confirm the local fixes actually ship before comparing results. The project uses PostgreSQL and a generated Prisma client.
2. Use a production build on an isolated staging database. Seed all six roles, two branches, two teams, mixed statuses, a three-lead officer, a 51-lead officer, a 5,000-lead team and one lead with 500 events. Add flag and automation histories. Include a separate test for large staff and model catalogs.
3. Run direct page loads and browser navigations separately. For each role, test open, repeat open, filter, clear, Back, next page and a save. Repeat before and after cache expiry. Capture SQL counts, full response size, p50/p95, browser requests, failures and cache hit rate. Use aggregate metrics only.
4. Run the repository tests in an isolated environment. The database suites create and delete synthetic records, and the i-CROP suite can claim queued work. Use an empty disposable database without real jobs. Check the environment guards in [tests](tests) first.

```sh
npx tsc --noEmit
npm run lint
npm run build
node --import tsx --test tests/db-read.test.mjs tests/sales-list.test.mjs
# Disposable localhost PostgreSQL only, with the schema already applied.
COUNTS_TEST_DATABASE=isolated DETAIL_TEST_DATABASE=isolated FLAG_TEST_DATABASE=isolated ICROP_TEST_DATABASE=isolated \
  node --import tsx --test --test-concurrency=1 tests/*.test.cjs
```

5. Release one change at a time. Compare against the same fixture and load. Stop rollout for a permission leak, stale ownership, wrong count, missing activity, duplicate claim, new timeout or a sustained p95 regression over 10%. Keep the previous query path available until parity is proven.
6. Verify the deployed CRM with normal authorized traffic. Record the result below. Local success alone does not establish the speed of the deployed site.

| Release | Route / role | Data size | p50 / p95 before | p50 / p95 after | Reads and KiB | Errors | Decision |
|---|---|---:|---|---|---|---|---|
| Pending | | | | | | | |
