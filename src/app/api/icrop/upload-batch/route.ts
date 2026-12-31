import { NextResponse } from "next/server";
import { assertRole } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { enqueueBatch, getBatchPayload } from "@/lib/icrop-jobs";
import { leadNo } from "@/lib/lead-options";

export async function POST(req: Request) {
  try {
    const admin = await assertRole("ADMIN");
    const body = (await req.json().catch(() => ({}))) as { leadIds?: unknown };
    const leadIds = Array.isArray(body.leadIds)
      ? [...new Set(body.leadIds.filter((id): id is number => Number.isInteger(id) && id > 0))]
      : [];

    if (leadIds.length === 0) {
      return NextResponse.json({ error: "leadIds array is required" }, { status: 400 });
    }
    if (leadIds.length > 100) {
      return NextResponse.json({ error: "Maximum 100 leads per batch upload" }, { status: 400 });
    }

    const leads = await prisma.lead.findMany({
      where: { id: { in: leadIds } },
      select: {
        id: true,
        name: true,
        phone: true,
        status: true,
        icropFilledAt: true,
        branch: { select: { name: true } },
        teamLeader: { select: { name: true } },
        salesOfficer: { select: { name: true, icropId: true, icropPassword: true } },
        model: { select: { name: true } },
      },
    });
    const byId = new Map(leads.map((l) => [l.id, l]));

    const results: {
      leadId: number;
      leadNo?: string;
      name?: string;
      phone?: string;
      branch?: string | null;
      teamLeader?: string | null;
      salesOfficer?: string | null;
      model?: string | null;
      success: boolean;
      enqueued?: boolean;
      jobId?: string;
      message?: string;
      error?: string;
    }[] = [];
    const eligibleIds: number[] = [];

    for (const leadId of leadIds) {
      const lead = byId.get(leadId);
      const base = lead
        ? {
            leadId,
            leadNo: leadNo(leadId),
            name: lead.name,
            phone: lead.phone,
            branch: lead.branch?.name ?? null,
            teamLeader: lead.teamLeader?.name ?? null,
            salesOfficer: lead.salesOfficer?.name ?? null,
            model: lead.model?.name ?? null,
          }
        : { leadId };

      if (!lead) {
        results.push({ ...base, success: false, error: "Lead not found" });
        continue;
      }
      if (lead.icropFilledAt) {
        results.push({ ...base, success: false, error: "Already uploaded to i-CROP" });
        continue;
      }
      if (lead.status !== "QUALIFIED" && lead.status !== "PENDING") {
        results.push({ ...base, success: false, error: `Lead status is ${lead.status}; only QUALIFIED or PENDING can be uploaded` });
        continue;
      }
      if (!lead.salesOfficer) {
        results.push({ ...base, success: false, error: "No Sales Officer assigned — cannot sign in to i-CROP" });
        continue;
      }
      if (!lead.salesOfficer.icropId || !lead.salesOfficer.icropPassword) {
        results.push({ ...base, success: false, error: `Sales Officer ${lead.salesOfficer.name} has no iCrop ID / password configured. Set it under Users → Edit details.` });
        continue;
      }

      eligibleIds.push(leadId);
      results.push({ ...base, success: true, enqueued: false, message: "Pending" });
    }

    let batchId: string | null = null;
    if (eligibleIds.length > 0) {
      const queued = await enqueueBatch(eligibleIds, admin.id);
      batchId = queued.batchId;
      // TEST ONLY: print the exact worker batch API payload in the server terminal on button click.
      // Does not claim or change job status; remove this block after testing.
      if (batchId) {
        const preview = await getBatchPayload(batchId);
        if (preview) {
          console.log(
            `\n================ [i-CROP TEST PAYLOAD] ================\n` +
              `POST /api/icrop/upload-batch -> batch jobId: ${batchId}\n` +
              `(Worker receives this same JSON from POST /api/icrop/next)\n` +
              `${JSON.stringify(preview, null, 2)}\n` +
              `=====================================================\n`,
          );
        }
      }
      const jobByLead = new Map(queued.enqueued.map((e) => [e.leadId, e.jobId]));
      const alreadyQueued = new Set(queued.alreadyQueued);

      for (const r of results) {
        if (!r.success) continue;
        const jobId = jobByLead.get(r.leadId);
        if (jobId) {
          r.enqueued = true;
          r.jobId = jobId;
          r.message = "Enqueued for i-CROP automation";
        } else if (alreadyQueued.has(r.leadId)) {
          // Already active in another batch/queue; still part of this request's non-error results.
          r.enqueued = false;
          r.message = "Already queued for i-CROP automation";
        } else {
          r.success = false;
          r.error = "Could not queue lead for i-CROP upload";
          r.message = undefined;
        }
      }
    }

    const succeeded = results.filter((r) => r.success).length;
    return NextResponse.json({
      success: true,
      batchId,
      total: results.length,
      succeeded,
      failed: results.length - succeeded,
      results,
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Batch i-CROP upload error:", error);
    return NextResponse.json({ error: "Failed to process batch upload" }, { status: 500 });
  }
}
