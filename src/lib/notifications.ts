import "server-only";
import type { Prisma } from "@prisma/client";
import { leadNo } from "./lead-options";
import { prisma } from "./db";
import { sendPushToUser } from "./push";

type Tx = Prisma.TransactionClient | typeof prisma;

/**
 * Drops a bell notification on a Team Leader whenever a lead lands in their lap
 * that still needs to be assigned to a Sales Officer. Safe to re-run: keyed on
 * (recipient, lead) so a re-assignment to the same TL never duplicates.
 * Also fires a Web Push to every device the TL has subscribed.
 */
export async function notifyTlAssignment(tx: Tx, leadId: number, teamLeaderId: string) {
  let created = false;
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
    created = true;
  } catch {
    // Duplicate — in-app row already there, skip push too.
  }
  if (created) {
    // Fire-and-forget: push failure must not fail the enclosing transaction.
    void sendPushToUser(teamLeaderId, {
      title: "New lead assigned",
      body: `${leadNo(leadId)} — pick a Sales Officer`,
      url: `/leads/${leadId}`,
      tag: `tl-assign-${leadId}`,
    }).catch(() => {});
  }
}
