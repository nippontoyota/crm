import "server-only";
import type { LeadStatus, Prisma } from "@prisma/client";
import { evaluateDuplicateEnquiry, type DuplicateActor, type DuplicateNotification, type MatchedLeadForPolicy } from "./duplicate-policy";
import { leadSourceLabel, LEGACY_TELE_IN_SUB_SOURCES, TELE_IN_SUB_SOURCES } from "./lead-options";
import { notifyTlAssignment } from "./notifications";
import { prisma } from "./db";

/** Keeps digits only and strips an Indian country code / leading 0, so the same number always matches. */
export function normalizePhone(raw: unknown): string {
  let digits = String(raw ?? "").replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2);
  if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  return digits;
}

export const isValidPhone = (phone: string) => /^\d{10}$/.test(phone);

/**
 * Picks CAC users for `count` new leads in round-robin order: the CAC who was assigned a lead
 * longest ago goes first. Returns one CAC id per lead (empty array if there are no active CAC users).
 */
export async function nextCacsRoundRobin(count: number, eligibleIds?: string[]): Promise<string[]> {
  const cacs = await prisma.user.findMany({
    where: { role: "CAC", isActive: true, ...(eligibleIds ? { id: { in: eligibleIds } } : {}) },
    select: { id: true, lastLeadAssignedAt: true, createdAt: true },
  });
  if (cacs.length === 0 || count === 0) return [];
  cacs.sort(
    (a, b) =>
      (a.lastLeadAssignedAt?.getTime() ?? 0) - (b.lastLeadAssignedAt?.getTime() ?? 0) ||
      a.createdAt.getTime() - b.createdAt.getTime(),
  );
  const result = Array.from({ length: count }, (_, i) => cacs[i % cacs.length].id);

  // Record assignment order so the next batch continues where this one stopped.
  const now = Date.now();
  const lastIndexFor = new Map<string, number>();
  result.forEach((id, i) => lastIndexFor.set(id, i));
  await Promise.all(
    [...lastIndexFor].map(([id, i]) =>
      prisma.user.update({ where: { id }, data: { lastLeadAssignedAt: new Date(now + i) } }),
    ),
  );
  return result;
}

export type NewLeadInput = {
  name: string;
  phone: string;
  email?: string | null;
  city?: string | null;
  source: string;
  leadSubSource?: string | null;
  additionalSources?: string[];
  /** Transient set of source labels for all records linked by a duplicate phone match. */
  sourceProvenance?: string[];
  sourceRef?: string | null;
  campaign?: string | null;
  eventName?: string | null;
  marketingCategory?: string | null;
  marketingSubCategory?: string | null;
  marketingPlanId?: string | null;
  t3drId?: string | null;
  enquiryNote?: string | null;
  modelId?: string | null;
};

export type Assignment =
  | { mode: "round_robin" }
  | { mode: "equal_distribution"; cacIds: string[] }
  | { mode: "by_source"; sourcePools: Record<string, string[]>; fallbackCacId: string }
  | { mode: "cac"; cacId: string }
  | { mode: "none" };

const sourceToken = (value: string) => value.trim().toLocaleUpperCase("en-US");
export const sourceAssignmentKey = (source: string, leadSubSource?: string | null) => {
  const token = source.trim().toLocaleUpperCase("en-US");
  const lowerToken = source.trim().toLocaleLowerCase("en-US");
  const directSubSource = TELE_IN_SUB_SOURCES.find(value => value.toLocaleUpperCase("en-US") === token);
  const legacySubSource = LEGACY_TELE_IN_SUB_SOURCES[lowerToken];
  const teleInSubSource = leadSubSource || directSubSource || legacySubSource;
  return teleInSubSource ? `TELE-IN::${sourceToken(teleInSubSource)}` : sourceToken(source);
};

export async function getAssignedCacIds(inputs: NewLeadInput[], assignment: Assignment): Promise<(string | null)[]> {
  if (assignment.mode === "round_robin") {
    const picked = await nextCacsRoundRobin(inputs.length);
    return inputs.map((_, index) => picked[index] ?? null);
  }
  if (assignment.mode === "equal_distribution") {
    const picked = await nextCacsRoundRobin(inputs.length, assignment.cacIds);
    return inputs.map((_, index) => picked[index] ?? null);
  }
  if (assignment.mode === "cac") return inputs.map(() => assignment.cacId);
  if (assignment.mode === "none") return inputs.map(() => null);

  const perSourceIndex = new Map<string, number>();
  return inputs.map(input => {
    const sourceKey = sourceAssignmentKey(input.source, input.leadSubSource);
    const pool = assignment.sourcePools[sourceKey] ?? assignment.sourcePools[sourceAssignmentKey(input.source)] ?? [assignment.fallbackCacId];
    const index = perSourceIndex.get(sourceKey) ?? 0;
    perSourceIndex.set(sourceKey, index + 1);
    return pool[index % pool.length] ?? assignment.fallbackCacId;
  });
}

export type CreateLeadsRejection = { index: number; phone: string; message: string };
export type CreateLeadsResult = { ids: number[]; rejected: CreateLeadsRejection[] };

async function emitNotifications(
  tx: Prisma.TransactionClient,
  notifications: DuplicateNotification[],
  leadId: number | null,
) {
  for (const notification of notifications) {
    const key = {
      recipientId: notification.recipientId,
      matchedLeadId: notification.matchedLeadId,
      type: notification.type,
      enquiryPhone: notification.enquiryPhone,
    };
    await tx.leadNotification.upsert({
      where: { recipientId_matchedLeadId_type_enquiryPhone: key },
      update: leadId ? { leadId, message: notification.message, enquiryDetail: notification.enquiryDetail } : {},
      create: { ...key, leadId, message: notification.message, enquiryDetail: notification.enquiryDetail },
    });
  }
}

/** Creates leads, assigns them to CAC users and writes the activity history. Returns created ids and policy rejections. */
export async function createLeads(
  inputs: NewLeadInput[],
  opts: {
    assignment: Assignment;
    createdById?: string | null;
    /** Acting user for duplicate/ownership restrictions; null means external intake. */
    actor?: DuplicateActor;
    uploadId?: string;
    uploadRecord?: Omit<Prisma.LeadUploadUncheckedCreateInput, "id" | "createdAt">;
    extra?: Partial<Prisma.LeadUncheckedCreateInput>;
    matchExistingSource?: boolean;
    assignedCacIds?: (string | null)[];
    createdRemarks?: (string | null)[];
  },
): Promise<CreateLeadsResult> {
  if (inputs.length === 0) return { ids: [], rejected: [] };
  if (opts.assignedCacIds && opts.assignedCacIds.length !== inputs.length)
    throw new Error("CAC assignment count does not match uploaded leads");

  // A phone match keeps the source already recorded for that customer. This also
  // makes source based assignment use the same source shown in the final lead.
  const phones = [...new Set(inputs.map((i) => i.phone))];
  const existing = await prisma.lead.findMany({
    where: { phone: { in: phones } },
    select: {
      id: true, phone: true, source: true, leadSubSource: true, additionalSources: true,
      status: true, soStatus: true, cacId: true, salesOfficerId: true, teamLeaderId: true, branchId: true,
    },
    orderBy: { id: "desc" },
  });
  const existingByPhone = new Map<string, (typeof existing)[number]>();
  const matchesByPhone = new Map<string, MatchedLeadForPolicy[]>();
  for (const lead of existing) {
    if (!existingByPhone.has(lead.phone)) existingByPhone.set(lead.phone, lead);
    const matches = matchesByPhone.get(lead.phone) ?? [];
    matches.push(lead);
    matchesByPhone.set(lead.phone, matches);
  }
  const effectiveInputs = inputs.map(input => {
    const matched = existingByPhone.get(input.phone);
    if (!matched) return input;
    const incomingLabel = leadSourceLabel(input.source, input.leadSubSource);
    const matchedLabel = leadSourceLabel(matched.source, matched.leadSubSource);
    const sourceProvenance = [...new Set([
      matchedLabel,
      ...matched.additionalSources,
      ...(input.additionalSources ?? []),
      incomingLabel,
    ])];
    const primarySource = opts.matchExistingSource ? matched.source : input.source;
    const primarySubSource = opts.matchExistingSource ? matched.leadSubSource : input.leadSubSource;
    const effectivePrimaryLabel = leadSourceLabel(primarySource, primarySubSource);
    const additionalSources = sourceProvenance.filter(source => sourceToken(source) !== sourceToken(effectivePrimaryLabel));
    return {
      ...input,
      source: primarySource,
      leadSubSource: primarySubSource,
      additionalSources,
      sourceProvenance,
    };
  });

  // Only allowed inputs consume round-robin CAC assignments.
  const allowedIndexes = inputs
    .map((input, index) => evaluateDuplicateEnquiry(opts.actor ?? null, input, matchesByPhone.get(input.phone) ?? []).outcome === "allow" ? index : -1)
    .filter(index => index >= 0);
  const allowedEffective = allowedIndexes.map(index => effectiveInputs[index]);
  const cacIdsForAllowed = opts.assignedCacIds
    ? allowedIndexes.map(index => opts.assignedCacIds![index])
    : await getAssignedCacIds(allowedEffective, opts.assignment);
  const cacIdByIndex = new Map(allowedIndexes.map((index, position) => [index, cacIdsForAllowed[position]]));

  const sourceStateByLeadId = new Map(existing.map(lead => {
    const primary = leadSourceLabel(lead.source, lead.leadSubSource);
    return [lead.id, {
      primary,
      sources: [...new Set([primary, ...lead.additionalSources])],
      status: lead.status,
      cacId: lead.cacId,
      salesOfficerId: lead.salesOfficerId,
      teamLeaderId: lead.teamLeaderId,
    }] as const;
  }));

  const ids: number[] = [];
  const rejected: CreateLeadsRejection[] = [];
  const now = new Date();
  await prisma.$transaction(async (tx) => {
    const uploadId = opts.uploadRecord
      ? (await tx.leadUpload.create({ data: opts.uploadRecord, select: { id: true } })).id
      : opts.uploadId;
    // Includes leads created earlier in this batch so duplicates inside one batch obey the same rules.
    const dynamicMatches = new Map(matchesByPhone);
    for (let i = 0; i < effectiveInputs.length; i++) {
      const input = effectiveInputs[i];
      const matches = dynamicMatches.get(input.phone) ?? [];
      const decision = evaluateDuplicateEnquiry(opts.actor ?? null, inputs[i], matches);
      const duplicateOfId = decision.duplicateOfId;
      if (decision.outcome === "reject") {
        rejected.push({ index: i, phone: input.phone, message: decision.message });
        await emitNotifications(tx, decision.notifications, null);
        continue;
      }
      const cacId = cacIdByIndex.get(i) ?? null;
      const matchedState = duplicateOfId ? sourceStateByLeadId.get(duplicateOfId) : undefined;
      if (decision.transferOwnershipToCacId && duplicateOfId) {
        await tx.lead.update({
          where: { id: duplicateOfId },
          data: { cacId: decision.transferOwnershipToCacId, assignedAt: now },
        });
        await tx.leadActivity.create({
          data: {
            leadId: duplicateOfId,
            userId: opts.createdById ?? null,
            type: "ASSIGNED",
            detail: "CAC ownership transferred",
            reason: decision.transferOwnershipToCacId,
          },
        });
        if (matchedState) sourceStateByLeadId.set(duplicateOfId, { ...matchedState, cacId: decision.transferOwnershipToCacId });
      }
      const { sourceProvenance, ...leadInput } = input;
      const additionalSources = [...new Set(input.additionalSources ?? [])];
      if (duplicateOfId && matchedState) {
        const incomingLabel = leadSourceLabel(input.source, input.leadSubSource);
        const combinedSources = [...new Set([...matchedState.sources, ...(sourceProvenance ?? additionalSources), incomingLabel])];
        const matchedAdditional = combinedSources.filter(source => sourceToken(source) !== sourceToken(matchedState.primary));
        await tx.lead.update({ where: { id: duplicateOfId }, data: { additionalSources: matchedAdditional } });
        sourceStateByLeadId.set(duplicateOfId, { ...matchedState, sources: combinedSources });
      }
      const lead = await tx.lead.create({
        data: {
          ...leadInput,
          additionalSources,
          duplicateOfId,
          cacId,
          assignedAt: cacId ? now : null,
          createdById: opts.createdById ?? null,
          uploadId,
          ...opts.extra,
        },
        select: { id: true },
      });
      const primary = leadSourceLabel(input.source, input.leadSubSource);
      const status = (opts.extra?.status as LeadStatus) ?? "FRESH";
      const soStatus = (opts.extra?.soStatus as MatchedLeadForPolicy["soStatus"]) ?? null;
      const salesOfficerId = typeof opts.extra?.salesOfficerId === "string" ? opts.extra.salesOfficerId : null;
      const teamLeaderId = typeof opts.extra?.teamLeaderId === "string" ? opts.extra.teamLeaderId : null;
      const branchId = typeof opts.extra?.branchId === "string" ? opts.extra.branchId : null;
      sourceStateByLeadId.set(lead.id, {
        primary,
        sources: [...new Set([primary, ...additionalSources, ...(sourceProvenance ?? [])])],
        status,
        cacId,
        salesOfficerId,
        teamLeaderId,
      });
      dynamicMatches.set(input.phone, [{
        id: lead.id, phone: input.phone, status, soStatus, cacId, salesOfficerId, teamLeaderId, branchId,
      }, ...matches]);
      ids.push(lead.id);
      await tx.leadActivity.create({
        data: {
          leadId: lead.id,
          userId: opts.createdById ?? null,
          type: "CREATED",
          detail: `Source: ${leadSourceLabel(input.source, input.leadSubSource, additionalSources)}`,
          remarks: opts.createdRemarks?.[i] ?? null,
        },
      });
      if (cacId) {
        await tx.leadActivity.create({
          data: {
            leadId: lead.id,
            userId: opts.createdById ?? null,
            type: "ASSIGNED",
            detail: opts.assignment.mode === "round_robin" ? "Round robin"
              : opts.assignment.mode === "equal_distribution" ? "Equal distribution"
              : opts.assignment.mode === "by_source" ? `Source: ${input.source}`
              : "Manual",
            reason: cacId,
          },
        });
      }
      await emitNotifications(tx, decision.notifications, lead.id);
      // Ring the bell for the Team Leader when a lead lands on them still needing an SO pick.
      if (teamLeaderId && !salesOfficerId) await notifyTlAssignment(tx, lead.id, teamLeaderId);
    }
  }, { maxWait: 10_000, timeout: 120_000 });
  return { ids, rejected };
}

/** Which leads a user may see. */
export function leadScope(user: { id: string; role: string }): Prisma.LeadWhereInput {
  switch (user.role) {
    case "ADMIN":
    case "SUB_ADMIN":
      return {};
    case "CAC":
      return { cacId: user.id };
    case "SALES_OFFICER":
      return { salesOfficerId: user.id };
    case "MARKETING_AGENT":
      return { createdById: user.id };
    case "TEAM_LEADER":
      // Leads the CAC handed to this Team Leader (still to assign), plus leads already with one of their Sales Officers.
      return { OR: [{ teamLeaderId: user.id }, { salesOfficer: { teamLeaderId: user.id } }] };
    case "SALES_MANAGER":
      // Every lead of the branch they manage.
      return { branch: { users: { some: { id: user.id, role: "SALES_MANAGER" } } } };
    case "VP_SALES":
      // Every lead across every branch / cluster.
      return {};
    case "CLUSTER_HEAD":
      // Every lead of a branch in this user's cluster.
      return { branch: { cluster: { heads: { some: { id: user.id, role: "CLUSTER_HEAD" } } } } };
    case "USED_CARS":
      // A single Used Cars user sees every used-car hand-off across all branches.
      return { isUsedCar: true };
    default:
      return { id: -1 };
  }
}
