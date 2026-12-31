import { timingSafeEqual } from "node:crypto";
import { prisma } from "./db";

export function authorized(req: Request, secret: string | undefined) {
  const value = req.headers.get("authorization");
  if (!secret || !value) return false;
  const expected = Buffer.from("Bearer " + secret);
  const supplied = Buffer.from(value);
  return supplied.length === expected.length && timingSafeEqual(expected, supplied);
}

export async function enqueue(leadId: number, requestedBy: string) {
  const now = new Date();
  return prisma.$transaction(async tx => {
    // An interrupted worker requires a manual retry after 30 minutes.
    await tx.icropLog.updateMany({
      where: { activeLeadId: leadId, status: "PROCESSING", startedAt: { lt: new Date(now.getTime() - 1800000) } },
      data: { activeLeadId: null, status: "EXPIRED", finishedAt: now, message: "Requeued after 30 minutes without a result" },
    });
    const created = await tx.icropLog.createMany({
      data: [{ leadId, requestedBy, activeLeadId: leadId, queuedAt: now }], skipDuplicates: true,
    });
    if (!created.count) return false;
    await tx.lead.update({ where: { id: leadId }, data: { icropPushRequestedAt: now, icropFilledAt: null } });
    return true;
  });
}

export async function claim() {
  return prisma.$transaction(async tx => {
    const [job] = await tx.$queryRaw<{ id: string; leadId: number; queuedAt: Date; startedAt: Date }[]>`
      UPDATE "IcropLog" SET status = 'PROCESSING', "startedAt" = CURRENT_TIMESTAMP AT TIME ZONE 'UTC'
      WHERE id = (SELECT id FROM "IcropLog" WHERE status = 'QUEUED'
        ORDER BY "queuedAt", id LIMIT 1 FOR UPDATE SKIP LOCKED)
      RETURNING id, "leadId", "queuedAt", "startedAt"`;
    if (!job) return null;
    const lead = await tx.lead.findUniqueOrThrow({
      where: { id: job.leadId },
      include: {
        model: { select: { name: true } },
        variant: { select: { name: true } },
        branch: { select: { name: true } },
        salesOfficer: { select: { name: true, icropId: true, icropPassword: true } },
        geoState: { select: { icropValue: true, name: true } },
        geoDistrict: { select: { icropValue: true, name: true } },
        geoCity: { select: { icropValue: true, name: true } },
        geoLocation: { select: { icropValue: true, name: true } },
      },
    });
    return { job, lead };
  });
}

export type Result = { jobId: string; leadId: number; status: "SUCCESS" | "FAILED"; reference?: string; message?: string };

export async function finish(result: Result) {
  const { jobId, leadId, status, reference, message } = result;
  const now = new Date();
  return prisma.$transaction(async tx => {
    const updated = await tx.icropLog.updateMany({
      where: { id: jobId, leadId, status: "PROCESSING", activeLeadId: leadId },
      data: { status, reference, message, finishedAt: now, activeLeadId: null },
    });
    if (!updated.count) {
      const old = await tx.icropLog.findUnique({ where: { id: jobId } });
      if (!old || old.leadId !== leadId) return 404;
      return old.status === status && old.reference === (reference ?? null) && old.message === (message ?? null) ? 200 : 409;
    }
    await tx.lead.update({ where: { id: leadId }, data: { icropFilledAt: status === "SUCCESS" ? now : null } });
    return 200;
  });
}
