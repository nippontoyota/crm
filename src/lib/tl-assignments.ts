import type { Prisma } from "@prisma/client";
import { startOfMonthIST, startOfTomorrowIST } from "./dates";

export const TL_ASSIGNED = "Team Leader assigned";

// Apply inside the current TL's tlLeads relation. Initial qualification assigns
// the TL, and subsequent handoffs are recorded on the qualification activity.
// Counting leads (rather than activities) counts a returning lead only once.
export function tlAssignmentsMTD(): Prisma.LeadWhereInput {
  const range = { gte: startOfMonthIST(), lt: startOfTomorrowIST() };
  return {
    OR: [
      { qualifiedAt: range },
      { activities: { some: { type: "QUALIFIED", reason: TL_ASSIGNED, createdAt: range } } },
    ],
  };
}

export function currentTLLeadsMTD(teamLeaderId: string): Prisma.LeadWhereInput {
  const range = { gte: startOfMonthIST(), lt: startOfTomorrowIST() };
  return {
    // Every lead currently with the TL or one of their Sales Officers (incl. SO-added walk-ins,
    // cold calls, service references) that entered the pipeline this month.
    AND: [
      { OR: [{ teamLeaderId }, { salesOfficer: { teamLeaderId } }] },
      {
        OR: [
          { qualifiedAt: range },
          { soAssignedAt: range },
          { createdAt: range },
          { activities: { some: { type: "QUALIFIED", reason: TL_ASSIGNED, createdAt: range } } },
        ],
      },
    ],
  };
}
