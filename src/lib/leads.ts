import "server-only";
import type { Prisma } from "@prisma/client";
import { leadSourceLabel, LEGACY_TELE_IN_SUB_SOURCES, TELE_IN_SUB_SOURCES } from "./lead-options";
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

/** Creates leads, assigns them to CAC users and writes the activity history. Returns the new lead ids. */
export async function createLeads(
  inputs: NewLeadInput[],
  opts: {
    assignment: Assignment;
    createdById?: string | null;
    uploadId?: string;
    uploadRecord?: Omit<Prisma.LeadUploadUncheckedCreateInput, "id" | "createdAt">;
    extra?: Partial<Prisma.LeadUncheckedCreateInput>;
    matchExistingSource?: boolean;
    assignedCacIds?: (string | null)[];
    createdRemarks?: (string | null)[];
    notifyPendingDuplicates?: boolean;
  },
): Promise<number[]> {
  if (inputs.length === 0) return [];

  // A phone match keeps the source already recorded for that customer. This also
  // makes source based assignment use the same source shown in the final lead.
  const phones = [...new Set(inputs.map((i) => i.phone))];
  const existing = await prisma.lead.findMany({
    where: { phone: { in: phones } },
    select: { id: true, phone: true, source: true, leadSubSource: true, additionalSources: true, status: true, cacId: true },
    orderBy: { id: "desc" },
  });
  const existingByPhone = new Map<string, (typeof existing)[number]>();
  for (const lead of existing) if (!existingByPhone.has(lead.phone)) existingByPhone.set(lead.phone, lead);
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

  const cacIds = opts.assignedCacIds ?? await getAssignedCacIds(effectiveInputs, opts.assignment);
  if (cacIds.length !== effectiveInputs.length) throw new Error("CAC assignment count does not match uploaded leads");

  // Flag possible duplicates: the latest existing lead with the same phone.
  const latestByPhone = new Map<string, number>();
  for (const e of existing) if (!latestByPhone.has(e.phone)) latestByPhone.set(e.phone, e.id);
  const sourceStateByLeadId = new Map(existing.map(lead => {
    const primary = leadSourceLabel(lead.source, lead.leadSubSource);
    return [lead.id, {
      primary,
      sources: [...new Set([primary, ...lead.additionalSources])],
      status: lead.status,
      cacId: lead.cacId,
    }] as const;
  }));

  const ids: number[] = [];
  const now = new Date();
  await prisma.$transaction(async (tx) => {
    const uploadId = opts.uploadRecord
      ? (await tx.leadUpload.create({ data: opts.uploadRecord, select: { id: true } })).id
      : opts.uploadId;
    for (let i = 0; i < effectiveInputs.length; i++) {
      const input = effectiveInputs[i];
      const cacId = cacIds[i];
      const duplicateOfId = latestByPhone.get(input.phone) ?? null;
      const { sourceProvenance, ...leadInput } = input;
      const additionalSources = [...new Set(input.additionalSources ?? [])];
      const matchedState = duplicateOfId ? sourceStateByLeadId.get(duplicateOfId) : undefined;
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
      latestByPhone.set(input.phone, lead.id);
      const primary = leadSourceLabel(input.source, input.leadSubSource);
      sourceStateByLeadId.set(lead.id, {
        primary,
        sources: [...new Set([primary, ...additionalSources, ...(sourceProvenance ?? [])])],
        status: opts.extra?.status ?? "FRESH",
        cacId,
      });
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
      if (opts.notifyPendingDuplicates && matchedState?.status === "PENDING" && matchedState.cacId) {
        await tx.leadNotification.create({
          data: { recipientId: matchedState.cacId, leadId: lead.id, matchedLeadId: duplicateOfId! },
        });
      }
    }
  }, { maxWait: 10_000, timeout: 120_000 });
  return ids;
}

/** Which leads a user may see. */
export function leadScope(user: { id: string; role: string }): Prisma.LeadWhereInput {
  switch (user.role) {
    case "ADMIN":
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
    default:
      return { id: -1 };
  }
}
