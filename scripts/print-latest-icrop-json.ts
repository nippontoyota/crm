/**
 * Print the latest uploaded i-CROP data as a batch JSON payload (stdout = pure JSON).
 *
 * Usage:
 *   npx tsx --env-file=.env scripts/print-latest-icrop-json.ts
 *
 * - If IcropBatch exists and has rows: prints the newest batch's exact worker payload.
 * - Otherwise (or before add-icrop-batches.sql is applied): prints the most recent
 *   IcropLog upload attempts mapped into the batch JSON format.
 */
import { Prisma } from "@prisma/client";
import { prisma } from "../src/lib/db";
import { getBatchPayload } from "../src/lib/icrop-jobs";
import { buildBatchPayload } from "../src/lib/icrop-payload";

const LEAD_INCLUDE = {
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

async function main() {
  const reg = await prisma.$queryRaw<{ t: string | null }[]>`SELECT to_regclass('"IcropBatch"')::text AS t`;
  if (reg[0]?.t) {
    const latest = await prisma.icropBatch.findFirst({ orderBy: { createdAt: "desc" }, select: { id: true, createdAt: true } });
    if (latest) {
      const payload = await getBatchPayload(latest.id);
      console.error(`[i-CROP] Latest batch ${latest.id} (created ${latest.createdAt.toISOString()})`);
      console.log(JSON.stringify(payload, null, 2));
      return;
    }
  }

  const logs = await prisma.$queryRaw<{ id: string; leadId: number; queuedAt: Date }[]>`
    SELECT id, "leadId", "queuedAt" FROM "IcropLog" ORDER BY "queuedAt" DESC, id ASC LIMIT 10
  `;
  if (logs.length > 0) {
    const seen = new Set<number>();
    const latestPerLead = logs.filter((l) => (seen.has(l.leadId) ? false : (seen.add(l.leadId), true)));
    const leads = await prisma.lead.findMany({ where: { id: { in: latestPerLead.map((l) => l.leadId) } }, include: LEAD_INCLUDE });
    const byId = new Map(leads.map((l) => [l.id, l]));
    const items = latestPerLead
      .filter((l) => byId.has(l.leadId))
      .map((l) => ({ jobId: l.id, queuedAt: l.queuedAt, lead: byId.get(l.leadId)! }));
    const payload = buildBatchPayload({ jobId: `recent-logs-${logs[0].queuedAt.toISOString().slice(0, 10)}`, timestamp: logs[0].queuedAt, items });
    console.error(`[i-CROP] No batches yet — showing latest ${items.length} IcropLog upload attempt(s) in the new batch JSON format:`);
    console.log(JSON.stringify(payload, null, 2));
    return;
  }

  const leads = await prisma.lead.findMany({ orderBy: { id: "desc" }, take: 5, include: LEAD_INCLUDE });
  const now = new Date();
  const payload = buildBatchPayload({
    jobId: "sample-latest-leads",
    timestamp: now,
    items: leads.map((l, i) => ({ jobId: `sample-log-${i + 1}`, queuedAt: l.createdAt, lead: l })),
  });
  console.error("[i-CROP] No uploads found — showing latest leads as a sample batch payload (jobIds are placeholders):");
  console.log(JSON.stringify(payload, null, 2));
}

main()
  .catch((e) => { console.error(e); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());
