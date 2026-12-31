import { randomUUID, timingSafeEqual } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "./db";
import { buildBatchPayload } from "./icrop-payload";

export function authorized(req: Request, secret: string | undefined) {
  const value = req.headers.get("authorization");
  if (!secret || !value) return false;
  const expected = Buffer.from("Bearer " + secret);
  const supplied = Buffer.from(value);
  return supplied.length === expected.length && timingSafeEqual(expected, supplied);
}

const RETRY_AFTER_MS = 1800000; // 30 minutes without a result
const LEGACY_CLAIM_LIMIT = 100;

export type EnqueueBatchResult = {
  batchId: string | null;
  enqueued: { leadId: number; jobId: string }[];
  alreadyQueued: number[];
};

function isUniqueViolation(e: unknown) {
  return e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";
}

/**
 * Queue eligible leadIds under ONE batch job. Each lead gets its own IcropLog row
 * (whose id is the per-lead jobId used for webhook reporting).
 * Leads that already have an active job are skipped and reported in `alreadyQueued`.
 */
export async function enqueueBatch(leadIds: number[], requestedBy: string): Promise<EnqueueBatchResult> {
  const ids = [...new Set(leadIds.filter((id) => Number.isInteger(id) && id > 0))];
  if (ids.length === 0) return { batchId: null, enqueued: [], alreadyQueued: [] };

  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      return await prisma.$transaction(async (tx) => {
        const now = new Date();
        // An interrupted worker requires a manual retry after 30 minutes.
        await tx.icropLog.updateMany({
          where: { activeLeadId: { in: ids }, status: "PROCESSING", startedAt: { lt: new Date(now.getTime() - RETRY_AFTER_MS) } },
          data: { activeLeadId: null, status: "EXPIRED", finishedAt: now, message: "Requeued after 30 minutes without a result" },
        });

        const active = await tx.icropLog.findMany({
          where: { activeLeadId: { in: ids } },
          select: { leadId: true },
        });
        const activeIds = new Set(active.map((row) => row.leadId));
        const toQueue = ids.filter((id) => !activeIds.has(id));
        const alreadyQueued = ids.filter((id) => activeIds.has(id));

        if (toQueue.length === 0) {
          return { batchId: null, enqueued: [], alreadyQueued };
        }

        const batch = await tx.icropBatch.create({
          data: { requestedById: requestedBy },
          select: { id: true },
        });

        const enqueued: { leadId: number; jobId: string }[] = [];
        for (const leadId of toQueue) {
          const log = await tx.icropLog.create({
            data: {
              leadId,
              batchId: batch.id,
              requestedBy,
              activeLeadId: leadId,
              status: "QUEUED",
              queuedAt: now,
            },
            select: { id: true },
          });
          enqueued.push({ leadId, jobId: log.id });
        }

        await tx.lead.updateMany({
          where: { id: { in: toQueue } },
          data: { icropPushRequestedAt: now, icropFilledAt: null },
        });

        return { batchId: batch.id, enqueued, alreadyQueued };
      });
    } catch (e) {
      // Concurrent enqueue for the same lead hit unique(activeLeadId); re-check active rows and retry.
      if (isUniqueViolation(e) && attempt < 2) continue;
      throw e;
    }
  }
  return { batchId: null, enqueued: [], alreadyQueued: ids };
}

export async function enqueue(leadId: number, requestedBy: string) {
  const result = await enqueueBatch([leadId], requestedBy);
  return result.enqueued.length === 1;
}

const CLAIM_LEAD_INCLUDE = {
  model: { select: { name: true } },
  variant: { select: { name: true } },
  branch: { select: { id: true, name: true } },
  salesOfficer: {
    select: {
      id: true,
      name: true,
      icropId: true,
      icropPassword: true,
      branch: { select: { id: true, name: true } },
    },
  },
  geoState: { select: { icropValue: true, name: true } },
  geoDistrict: { select: { icropValue: true, name: true } },
  geoCity: { select: { icropValue: true, name: true } },
  geoLocation: { select: { icropValue: true, name: true } },
} satisfies Prisma.LeadInclude;

type ClaimedBatch = {
  /** Batch id (or ad-hoc id for legacy non-batch rows). */
  batchId: string;
  createdAt: Date;
  items: { jobId: string; queuedAt: Date; lead: Prisma.LeadGetPayload<{ include: typeof CLAIM_LEAD_INCLUDE }> }[];
};

/**
 * Build the exact batch API payload for an existing batch WITHOUT claiming it
 * (does not change any job status). Used for terminal preview on Upload.
 */
export async function getBatchPayload(batchId: string) {
  const batch = await prisma.icropBatch.findUnique({
    where: { id: batchId },
    include: { logs: { include: { lead: { include: CLAIM_LEAD_INCLUDE } } } },
  });
  if (!batch) return null;
  return buildBatchPayload({
    jobId: batch.id,
    timestamp: batch.createdAt,
    items: batch.logs.map((l) => ({ jobId: l.id, queuedAt: l.queuedAt, lead: l.lead })),
  });
}

/**
 * Claim ONE batch atomically (all its QUEUED leads) so a single worker processes it.
 * Falls back to claiming legacy non-batch QUEUED rows as one ad-hoc batch.
 */
export async function claimBatch(): Promise<ClaimedBatch | null> {
  return prisma.$transaction(async (tx) => {
    const batches = await tx.$queryRaw<{ id: string; createdAt: Date }[]>`
      SELECT b.id, b."createdAt"
      FROM "IcropBatch" b
      WHERE EXISTS (SELECT 1 FROM "IcropLog" l WHERE l."batchId" = b.id AND l.status = 'QUEUED')
      ORDER BY b."createdAt" ASC, b.id ASC
      LIMIT 1
      FOR UPDATE SKIP LOCKED
    `;

    if (batches.length > 0) {
      const batch = batches[0];
      const claimed = await tx.$queryRaw<{ id: string }[]>`
        UPDATE "IcropLog"
        SET status = 'PROCESSING', "startedAt" = CURRENT_TIMESTAMP AT TIME ZONE 'UTC'
        WHERE "batchId" = ${batch.id} AND status = 'QUEUED'
        RETURNING id
      `;
      const ids = claimed.map((c) => c.id);
      const logs = ids.length
        ? await tx.icropLog.findMany({
            where: { id: { in: ids } },
            include: { lead: { include: CLAIM_LEAD_INCLUDE } },
          })
        : [];
      logs.sort((a, b) => a.queuedAt.getTime() - b.queuedAt.getTime() || a.id.localeCompare(b.id));
      return {
        batchId: batch.id,
        createdAt: batch.createdAt,
        items: logs.map((l) => ({ jobId: l.id, queuedAt: l.queuedAt, lead: l.lead })),
      };
    }

    // Legacy queued rows created before batch jobs existed (no batchId).
    const legacy = await tx.$queryRaw<{ id: string }[]>`
      UPDATE "IcropLog"
      SET status = 'PROCESSING', "startedAt" = CURRENT_TIMESTAMP AT TIME ZONE 'UTC'
      WHERE id IN (
        SELECT id FROM "IcropLog"
        WHERE "batchId" IS NULL AND status = 'QUEUED'
        ORDER BY "queuedAt" ASC, id ASC
        LIMIT ${LEGACY_CLAIM_LIMIT}
        FOR UPDATE SKIP LOCKED
      )
      RETURNING id
    `;
    if (legacy.length === 0) return null;
    const ids = legacy.map((l) => l.id);
    const logs = await tx.icropLog.findMany({
      where: { id: { in: ids } },
      include: { lead: { include: CLAIM_LEAD_INCLUDE } },
    });
    logs.sort((a, b) => a.queuedAt.getTime() - b.queuedAt.getTime() || a.id.localeCompare(b.id));
    const createdAt = logs[0]?.queuedAt ?? new Date();
    return {
      batchId: randomUUID(),
      createdAt,
      items: logs.map((l) => ({ jobId: l.id, queuedAt: l.queuedAt, lead: l.lead })),
    };
  });
}

export async function claim() {
  const batch = await claimBatch();
  if (!batch) return null;
  const first = batch.items[0];
  if (!first) return null;
  return { job: { id: first.jobId, leadId: first.lead.id, queuedAt: first.queuedAt, startedAt: new Date() }, lead: first.lead };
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
