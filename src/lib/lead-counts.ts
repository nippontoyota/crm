import { Prisma } from "@prisma/client";
import { unstable_cache } from "next/cache";
import { prisma } from "./db";
import { dateRangeWhere, fromDateInput, toDateInput, todayIST, type DateRange } from "./dates";
import { STATUS_BADGE, STATUS_LABELS, leadNo } from "./lead-options";

const options = { revalidate: 30, tags: ["lead-counts"] };

// Include the complete access scope and filters in the key. Only numbers are stored.
export const countLeads = unstable_cache(
  async (where: Prisma.LeadWhereInput) => prisma.lead.count({ where }),
  ["lead-count-v1"], options,
);

// Prisma stores DateTime as UTC in PostgreSQL timestamp columns without a time zone.
// Bind the UTC wall time explicitly so the session time zone cannot shift midnight.
function timestamp(value: Date) {
  return Prisma.sql`${value.toISOString().slice(0, -1)}::timestamp`;
}

function inRange(column: Prisma.Sql, range: DateRange) {
  const bounds = dateRangeWhere(range);
  const from = bounds?.gte ? Prisma.sql`${column} >= ${timestamp(bounds.gte)}` : Prisma.sql`TRUE`;
  const to = bounds?.lt ? Prisma.sql`${column} < ${timestamp(bounds.lt)}` : Prisma.sql`TRUE`;
  return Prisma.sql`${from} AND ${to}`;
}

export type Counts = Record<"total" | "fresh" | "followUp" | "dueToday" | "overdue" | "booked" | "bookedMonth" |
  "retailed" | "retailedMonth" | "lost" | "allInRange" | "bookedInRange" | "retailedInRange", number>;

export async function salesCounts(officer: string, day: string, all: DateRange, booked: DateRange, retailed: DateRange) {
  const today = fromDateInput(day);
  const tomorrow = new Date(today.getTime() + 86400000);
  const month = fromDateInput(day.slice(0, 8) + "01");
  const [counts] = await prisma.$queryRaw<Counts[]>`
    SELECT count(*)::int AS total,
      count(*) FILTER (WHERE "soStatus" = 'FRESH')::int AS fresh,
      count(*) FILTER (WHERE "soStatus" = 'FOLLOW_UP')::int AS "followUp",
      count(*) FILTER (WHERE "soStatus" = 'FOLLOW_UP' AND "soNextFollowUpAt" >= ${timestamp(today)} AND "soNextFollowUpAt" < ${timestamp(tomorrow)})::int AS "dueToday",
      count(*) FILTER (WHERE "soStatus" = 'FOLLOW_UP' AND "soNextFollowUpAt" < ${timestamp(today)})::int AS overdue,
      count(*) FILTER (WHERE "soStatus" = 'BOOKED')::int AS booked,
      count(*) FILTER (WHERE "bookedAt" >= ${timestamp(month)})::int AS "bookedMonth",
      count(*) FILTER (WHERE "soStatus" = 'RETAILED')::int AS retailed,
      count(*) FILTER (WHERE "retailedAt" >= ${timestamp(month)})::int AS "retailedMonth",
      count(*) FILTER (WHERE "soStatus" IN ('LOST', 'BOOKING_CANCELLED'))::int AS lost,
      count(*) FILTER (WHERE ${inRange(Prisma.sql`"soAssignedAt"`, all)})::int AS "allInRange",
      count(*) FILTER (WHERE "soStatus" = 'BOOKED' AND ${inRange(Prisma.sql`"bookedAt"`, booked)})::int AS "bookedInRange",
      count(*) FILTER (WHERE "soStatus" = 'RETAILED' AND ${inRange(Prisma.sql`"retailedAt"`, retailed)})::int AS "retailedInRange"
    FROM "Lead" WHERE "salesOfficerId" = ${officer}`;
  return counts;
}

export const cachedSalesCounts = unstable_cache(salesCounts, ["so-dashboard-counts-v1"], options);

/** Used-car (month) and MTD assigned counts for one CAC, bounded by the IST day. */
export async function cacKpiCounts(cacId: string, day = todayIST()) {
  const month = fromDateInput(day.slice(0, 8) + "01");
  const [usedCarMonth, mtdAssigned] = await Promise.all([
    prisma.lead.count({ where: { cacId, tradeIn: "Yes", qualifiedAt: { gte: month } } }),
    prisma.lead.count({ where: { cacId, assignedAt: { gte: month, lte: new Date() } } }),
  ]);
  return { usedCarMonth, mtdAssigned };
}

export const cachedCacKpiCounts = unstable_cache(cacKpiCounts, ["cac-dashboard-kpi-v1"], options);

/* ---------- CAC status-change trend (IST buckets from LeadActivity) ---------- */

export const TREND_STATUSES = ["QUALIFIED", "LOST", "PENDING"] as const;
export type TrendStatus = (typeof TREND_STATUSES)[number];
const TREND_FIELDS: Record<TrendStatus, "qualified" | "lost" | "pending"> = {
  QUALIFIED: "qualified", LOST: "lost", PENDING: "pending",
};
const MONTH_LABELS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export type TrendEvent = { leadId: number; type: TrendStatus; createdAt: Date };
export type TrendBucket = {
  key: string;
  label: string;
  qualified: number;
  lost: number;
  pending: number;
  /** Deduplicated lead ids behind each series in this bucket, for drill-down. */
  leads: Record<"qualified" | "lost" | "pending", number[]>;
};
export type TrendLead = {
  id: number; no: string; name: string; phone: string;
  stage: string; stageBadge: string; salesOfficer: string;
  model: string | null; testDrive: boolean;
};

function emptyBucket(key: string, label: string): TrendBucket {
  return { key, label, qualified: 0, lost: 0, pending: 0, leads: { qualified: [], lost: [], pending: [] } };
}

function daysOfMonthToDate(day: string): string[] {
  const start = fromDateInput(day.slice(0, 8) + "01").getTime();
  const end = fromDateInput(day).getTime();
  const keys: string[] = [];
  for (let t = start; t <= end; t += 86400000) keys.push(toDateInput(new Date(t)));
  return keys;
}

function monthsEnding(monthKey: string, count: number): string[] {
  const [year, month] = monthKey.split("-").map(Number);
  const last = year * 12 + month - 1;
  return Array.from({ length: count }, (_, i) => {
    const index = last - count + 1 + i;
    return `${String(Math.floor(index / 12)).padStart(4, "0")}-${String(index % 12 + 1).padStart(2, "0")}`;
  });
}

/** Zero-fills IST day (month to date) and month (trailing 12) buckets from status-change events. */
export function buildStatusTrend(events: TrendEvent[], day: string, now = new Date()) {
  const dailyKeys = daysOfMonthToDate(day);
  const monthlyKeys = monthsEnding(day.slice(0, 7), 12);
  const daily = new Map(dailyKeys.map((key) => [key, emptyBucket(key, String(Number(key.slice(8))))]));
  const monthly = new Map(monthlyKeys.map((key) => [key, emptyBucket(key, MONTH_LABELS[Number(key.slice(5, 7)) - 1])]));

  for (const event of events) {
    if (event.createdAt.getTime() > now.getTime()) continue;
    const field = TREND_FIELDS[event.type];
    if (!field) continue;
    const istDay = toDateInput(event.createdAt);
    if (istDay > day) continue;
    for (const bucket of [daily.get(istDay), monthly.get(istDay.slice(0, 7))]) {
      if (!bucket) continue;
      bucket[field] += 1;
      if (!bucket.leads[field].includes(event.leadId)) bucket.leads[field].push(event.leadId);
    }
  }
  return { daily: dailyKeys.map((k) => daily.get(k)!), monthly: monthlyKeys.map((k) => monthly.get(k)!) };
}

export async function cacStatusTrend(cacId: string, day = todayIST()): Promise<ReturnType<typeof buildStatusTrend> & { drill: Record<number, TrendLead> }> {
  const twelveMonthsStart = fromDateInput(monthsEnding(day.slice(0, 7), 12)[0] + "-01");
  const tomorrow = new Date(fromDateInput(day).getTime() + 86400000);
  const now = new Date();
  const rows = await prisma.leadActivity.findMany({
    where: { lead: { cacId }, type: { in: [...TREND_STATUSES] }, createdAt: { gte: twelveMonthsStart, lt: tomorrow } },
    select: {
      leadId: true, type: true, createdAt: true,
      lead: {
        select: {
          id: true, name: true, phone: true, status: true, testDriveDone: true,
          teamLeader: { select: { name: true } }, model: { select: { name: true } },
        },
      },
    },
  });
  const events: TrendEvent[] = [];
  const drill: Record<number, TrendLead> = {};
  for (const row of rows) {
    if (!TREND_STATUSES.includes(row.type as TrendStatus) || !row.lead) continue;
    events.push({ leadId: row.leadId, type: row.type as TrendStatus, createdAt: row.createdAt });
    const l = row.lead;
    if (!drill[l.id]) drill[l.id] = {
      id: l.id, no: leadNo(l.id), name: l.name, phone: l.phone,
      stage: STATUS_LABELS[l.status], stageBadge: STATUS_BADGE[l.status],
      salesOfficer: l.teamLeader?.name ?? "—", model: l.model?.name ?? null, testDrive: l.testDriveDone,
    };
  }
  return { ...buildStatusTrend(events, day, now), drill };
}

export const cachedCacStatusTrend = unstable_cache(cacStatusTrend, ["cac-status-trend-v1"], options);
