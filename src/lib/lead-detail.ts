import "server-only";
import { prisma } from "./db";
import { leadScope } from "./leads";

export function getLeadDetail(id: number, user: { id: string; role: string }) {
  const manager = user.role === "SALES_MANAGER";
  const cac = user.role === "CAC";
  return prisma.lead.findFirst({
    relationLoadStrategy: "join",
    where: { id, ...leadScope(user) },
    include: {
      cac: { select: { id: true, name: true } },
      salesOfficer: { select: { id: true, name: true } },
      teamLeader: { select: { name: true } },
      branch: { select: {
        name: true,
        _count: cac && { select: { users: { where: { role: "SALES_MANAGER", isActive: true } } } },
      } },
      createdBy: { select: { name: true } },
      upload: { select: { fileName: true } },
      model: { select: { name: true } },
      variant: { select: { name: true } },
      bookingSecondVariant: { select: { name: true } },
      bookingColor1: { select: { name: true } },
      bookingColor2: { select: { name: true } },
      ...(cac || manager ? {
        flags: {
          where: manager ? {} : { openedById: user.id },
          orderBy: { openedAt: "desc" as const },
          select: {
            id: true, leadId: true, openedByName: true, openedAt: true, remark: true, closedAt: true,
            resolution: manager, closedByName: manager, closedByRole: manager,
          },
        },
        _count: cac && { select: { flags: { where: { closedAt: null } } } },
      } : {}),
      icropLogs: { orderBy: { queuedAt: "desc" } },
      activities: { orderBy: { createdAt: "desc" }, include: { user: { select: { name: true } } } },
    },
  });
}

type Detail = NonNullable<Awaited<ReturnType<typeof getLeadDetail>>>;

export async function assignmentNames(lead: Detail) {
  const names = new Map<string, string>();
  for (const person of [lead.cac, lead.salesOfficer]) {
    if (person) names.set(person.id, person.name);
  }
  const missing = new Set<string>();
  for (const event of lead.activities) {
    if (event.type === "ASSIGNED" && event.reason && !names.has(event.reason)) missing.add(event.reason);
  }
  if (missing.size) {
    const users = await prisma.user.findMany({
      where: { id: { in: [...missing] } }, select: { id: true, name: true },
    });
    for (const person of users) names.set(person.id, person.name);
  }
  return names;
}
