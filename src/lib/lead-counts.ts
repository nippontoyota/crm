import { Prisma } from "@prisma/client";
import { unstable_cache } from "next/cache";
import { prisma } from "./db";
import { dateRangeWhere, fromDateInput, type DateRange } from "./dates";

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
