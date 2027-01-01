import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "./db";

type Tx = Prisma.TransactionClient | typeof prisma;

/**
 * Drops a bell notification on a Team Leader whenever a lead lands in their lap
 * that still needs to be assigned to a Sales Officer. Safe to re-run: keyed on
 * (recipient, lead) so a re-assignment to the same TL never duplicates.
 */
export async function notifyTlAssignment(tx: Tx, leadId: number, teamLeaderId: string) {
  try {
    await tx.leadNotification.create({
      data: {
        recipientId: teamLeaderId,
        leadId,
        matchedLeadId: leadId,
        type: "TL_ASSIGNMENT",
        message: "New lead assigned — pick a Sales Officer",
      },
    });
  } catch {
    // Duplicate (same TL already notified for this lead) — ignore.
  }
}
