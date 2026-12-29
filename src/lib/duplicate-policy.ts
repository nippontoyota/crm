import { leadSourceLabel } from "./lead-options";

export const SAME_BRANCH_SO_MESSAGE = "Same lead assigned to this SO";
export const ALREADY_QUALIFIED_MESSAGE = "Already qualified to this CAC";
export const WALK_IN_DUPLICATE_MESSAGE = "Same lead already added in Walk-in for this branch";
export const CAC_REPEAT_ENQUIRY_MESSAGE = "IT is marked as pending/not qualified but repeatedly making enquirey";

export type DuplicateActor = { id: string; role: string; branchId?: string | null } | null;

export type MatchedLeadForPolicy = {
  id: number;
  phone: string;
  status: "FRESH" | "PENDING" | "QUALIFIED" | "LOST" | string;
  soStatus: "FRESH" | "FOLLOW_UP" | "LOST" | "BOOKED" | "RETAILED" | "BOOKING_CANCELLED" | null | string;
  cacId: string | null;
  salesOfficerId: string | null;
  teamLeaderId: string | null;
  branchId: string | null;
};

export type EnquiryForPolicy = {
  name: string;
  phone: string;
  source: string;
  leadSubSource?: string | null;
  enquiryNote?: string | null;
};

export type DuplicateNotification = {
  recipientId: string;
  matchedLeadId: number;
  type: "SALES_REPEAT_ENQUIRY" | "CAC_PENDING_OR_LOST_REPEAT_ENQUIRY" | "CAC_QUALIFIED_CONFLICT";
  message: string | null;
  enquiryDetail: string;
  enquiryPhone: string;
};

export type DuplicateDecision =
  | { outcome: "allow"; duplicateOfId: number | null; transferOwnershipToCacId?: string; notifications: DuplicateNotification[] }
  | { outcome: "reject"; message: string; duplicateOfId: number; notifications: DuplicateNotification[] };

/** Terminal outcomes can be re-opened by a new lead for the same phone. A booking is not terminal. */
export function isTerminalLead(lead: Pick<MatchedLeadForPolicy, "status" | "soStatus">): boolean {
  return lead.status === "LOST" || lead.soStatus === "LOST" || lead.soStatus === "RETAILED"
    || lead.soStatus === "BOOKING_CANCELLED";
}

/** Decides whether a phone-matched enquiry may be created, and which owners to notify. */
export function evaluateDuplicateEnquiry(
  actor: DuplicateActor,
  enquiry: EnquiryForPolicy,
  /** Matching leads ordered by id descending (newest first). */
  matches: MatchedLeadForPolicy[],
): DuplicateDecision {
  const latestMatch = matches[0] ?? null;
  const activeMatch = matches.find(match => !isTerminalLead(match)) ?? null;
  const cacPendingOrLostMatch = matches.find(
    match => (match.status === "PENDING" || match.status === "LOST") && !!match.cacId,
  ) ?? null;

  const enquiryDetail = [
    enquiry.name,
    leadSourceLabel(enquiry.source, enquiry.leadSubSource),
    enquiry.enquiryNote?.trim() || null,
  ].filter(Boolean).join(" · ");

  const notifications: DuplicateNotification[] = [];
  const addNotification = (
    recipientId: string | null | undefined,
    matchedLeadId: number,
    type: DuplicateNotification["type"],
    message: string | null,
  ) => {
    if (!recipientId) return;
    if (notifications.some(n => n.recipientId === recipientId && n.matchedLeadId === matchedLeadId && n.type === type)) return;
    notifications.push({ recipientId, matchedLeadId, type, message, enquiryDetail, enquiryPhone: enquiry.phone });
  };

  // Every repeat enquiry about an active lead notifies its assigned sales-side owners.
  if (activeMatch) {
    addNotification(activeMatch.salesOfficerId, activeMatch.id, "SALES_REPEAT_ENQUIRY", null);
    addNotification(activeMatch.teamLeaderId, activeMatch.id, "SALES_REPEAT_ENQUIRY", null);
  }
  // CACs are notified when their Pending / Lost ("not qualified") lead is enquired about again.
  if (cacPendingOrLostMatch) {
    addNotification(
      cacPendingOrLostMatch.cacId,
      cacPendingOrLostMatch.id,
      "CAC_PENDING_OR_LOST_REPEAT_ENQUIRY",
      CAC_REPEAT_ENQUIRY_MESSAGE,
    );
  }

  if (!latestMatch) return { outcome: "allow", duplicateOfId: null, notifications };

  const sameBranch = (branchId: string | null | undefined) =>
    !!actor?.branchId && !!branchId && actor.branchId === branchId;
  const isSoOrTl = actor?.role === "SALES_OFFICER" || actor?.role === "TEAM_LEADER";

  // Rule 1: another SO in the same branch owns the active lead.
  if (isSoOrTl && activeMatch && sameBranch(activeMatch.branchId)
    && activeMatch.salesOfficerId && activeMatch.salesOfficerId !== actor!.id) {
    return {
      outcome: "reject", message: SAME_BRANCH_SO_MESSAGE, duplicateOfId: activeMatch.id, notifications,
    };
  }

  // Rule 6: SO/TL Walk-in cannot duplicate an active lead in the same branch.
  if (isSoOrTl && enquiry.source === "Walk-in" && activeMatch && sameBranch(activeMatch.branchId)) {
    return {
      outcome: "reject", message: WALK_IN_DUPLICATE_MESSAGE, duplicateOfId: activeMatch.id, notifications,
    };
  }

  // Rule 8: an active lead already qualified with a different CAC blocks that CAC, but still notifies them.
  if (actor?.role === "CAC" && activeMatch && activeMatch.status === "QUALIFIED"
    && activeMatch.cacId && activeMatch.cacId !== actor.id) {
    addNotification(activeMatch.cacId, activeMatch.id, "CAC_QUALIFIED_CONFLICT", ALREADY_QUALIFIED_MESSAGE);
    return {
      outcome: "reject", message: ALREADY_QUALIFIED_MESSAGE, duplicateOfId: activeMatch.id, notifications,
    };
  }

  // Rule 7: CAC2 qualifies a phone previously Lost ("not qualified") with CAC1 -> transfer CAC ownership.
  const transferOwnershipToCacId = !activeMatch
    && actor?.role === "CAC" && latestMatch.status === "LOST"
    && latestMatch.cacId && latestMatch.cacId !== actor.id
    ? actor.id : undefined;

  return { outcome: "allow", duplicateOfId: latestMatch.id, transferOwnershipToCacId, notifications };
}
