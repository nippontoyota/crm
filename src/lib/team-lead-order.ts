import type { Prisma } from "@prisma/client";

export function teamLeadGroups(today: Date) {
  const notOverdue: Prisma.LeadWhereInput = {
    OR: [{ soNextFollowUpAt: null }, { soNextFollowUpAt: { gte: today } }, { soStatus: { in: ["LOST", "BOOKING_CANCELLED"] } }],
  };
  return [
    {
      filter: {
        soNextFollowUpAt: { lt: today },
        OR: [{ soStatus: null }, { soStatus: { notIn: ["LOST", "BOOKING_CANCELLED"] } }],
      },
      order: [{ soNextFollowUpAt: "asc" }, { id: "asc" }],
    },
    {
      filter: { ...notOverdue, salesOfficerId: null },
      order: [{ createdAt: "asc" }, { id: "asc" }],
    },
    {
      filter: { ...notOverdue, salesOfficerId: { not: null } },
      order: [{ createdAt: "desc" }, { id: "desc" }],
    },
  ] satisfies { filter: Prisma.LeadWhereInput; order: Prisma.LeadOrderByWithRelationInput[] }[];
}

// Translate a page offset into non-overlapping slices of the ordered groups.
export function pageSlices(counts: number[], offset: number, size: number) {
  const slices: { index: number; skip: number; take: number }[] = [];
  for (const [index, count] of counts.entries()) {
    if (offset >= count) {
      offset -= count;
      continue;
    }
    const take = Math.min(size, count - offset);
    slices.push({ index, skip: offset, take });
    size -= take;
    if (!size) break;
    offset = 0;
  }
  return slices;
}

export const newestAssigned: Prisma.LeadOrderByWithRelationInput[] = [
  { soAssignedAt: { sort: "desc", nulls: "last" } }, { id: "desc" },
];

export function salesOfficerGroups() {
  // Fresh status takes priority even when a test drive or i-CROP was recorded.
  const remaining: Prisma.LeadWhereInput = { soStatus: { not: "FRESH" } };
  return [
    { filter: { OR: [{ soStatus: "FRESH" }, { soStatus: null }] }, order: newestAssigned },
    { filter: { ...remaining, icropFilledAt: null, testDriveDone: false }, order: newestAssigned },
    { filter: { ...remaining, icropFilledAt: null, testDriveDone: true }, order: newestAssigned },
    { filter: { ...remaining, icropFilledAt: { not: null } }, order: newestAssigned },
  ] satisfies { filter: Prisma.LeadWhereInput; order: Prisma.LeadOrderByWithRelationInput[] }[];
}
