import "server-only";
import type { Prisma } from "@prisma/client";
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
export async function nextCacsRoundRobin(count: number): Promise<string[]> {
  const cacs = await prisma.user.findMany({
    where: { role: "CAC", isActive: true },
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
  sourceRef?: string | null;
  campaign?: string | null;
  eventName?: string | null;
  enquiryNote?: string | null;
  modelId?: string | null;
};

export type Assignment = { mode: "round_robin" } | { mode: "cac"; cacId: string } | { mode: "none" };

/** Creates leads, assigns them to CAC users and writes the activity history. Returns the new lead ids. */
export async function createLeads(
  inputs: NewLeadInput[],
  opts: { assignment: Assignment; createdById?: string | null; uploadId?: string; extra?: Partial<Prisma.LeadUncheckedCreateInput> },
): Promise<number[]> {
  if (inputs.length === 0) return [];

  let cacIds: (string | null)[];
  if (opts.assignment.mode === "round_robin") {
    const picked = await nextCacsRoundRobin(inputs.length);
    cacIds = inputs.map((_, i) => picked[i] ?? null);
  } else if (opts.assignment.mode === "cac") {
    cacIds = inputs.map(() => (opts.assignment as { cacId: string }).cacId);
  } else {
    cacIds = inputs.map(() => null);
  }

  // Flag possible duplicates: the latest existing lead with the same phone.
  const phones = [...new Set(inputs.map((i) => i.phone))];
  const existing = await prisma.lead.findMany({
    where: { phone: { in: phones } },
    select: { id: true, phone: true },
    orderBy: { id: "desc" },
  });
  const latestByPhone = new Map<string, number>();
  for (const e of existing) if (!latestByPhone.has(e.phone)) latestByPhone.set(e.phone, e.id);

  const ids: number[] = [];
  const now = new Date();
  await prisma.$transaction(async (tx) => {
    for (let i = 0; i < inputs.length; i++) {
      const input = inputs[i];
      const cacId = cacIds[i];
      const lead = await tx.lead.create({
        data: {
          ...input,
          duplicateOfId: latestByPhone.get(input.phone) ?? null,
          cacId,
          assignedAt: cacId ? now : null,
          createdById: opts.createdById ?? null,
          uploadId: opts.uploadId,
          ...opts.extra,
        },
        select: { id: true },
      });
      latestByPhone.set(input.phone, lead.id);
      ids.push(lead.id);
      await tx.leadActivity.create({
        data: { leadId: lead.id, userId: opts.createdById ?? null, type: "CREATED", detail: `Source: ${input.source}` },
      });
      if (cacId) {
        await tx.leadActivity.create({
          data: {
            leadId: lead.id,
            userId: opts.createdById ?? null,
            type: "ASSIGNED",
            detail: opts.assignment.mode === "round_robin" ? "Round robin" : "Manual",
            reason: cacId,
          },
        });
      }
    }
  });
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
