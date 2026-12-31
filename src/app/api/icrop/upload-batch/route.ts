import { NextResponse } from "next/server";
import { assertRole } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { enqueue } from "@/lib/icrop-jobs";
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

    const results = [];
    for (const leadId of leadIds) {
      const lead = byId.get(leadId);
      if (!lead) {
        results.push({ leadId, success: false, error: "Lead not found" });
        continue;
      }
      if (lead.icropFilledAt) {
        results.push({ leadId, leadNo: leadNo(leadId), name: lead.name, success: false, error: "Already uploaded to i-CROP" });
        continue;
      }
      if (lead.status !== "QUALIFIED" && lead.status !== "PENDING") {
        results.push({ leadId, leadNo: leadNo(leadId), name: lead.name, success: false, error: `Lead status is ${lead.status}; only QUALIFIED or PENDING can be uploaded` });
        continue;
      }
      if (!lead.salesOfficer) {
        results.push({ leadId, leadNo: leadNo(leadId), name: lead.name, success: false, error: "No Sales Officer assigned — cannot sign in to i-CROP" });
        continue;
      }
      if (!lead.salesOfficer.icropId || !lead.salesOfficer.icropPassword) {
        results.push({ leadId, leadNo: leadNo(leadId), name: lead.name, success: false, error: `Sales Officer ${lead.salesOfficer.name} has no iCrop ID / password configured. Set it under Users → Edit details.` });
        continue;
      }

      const enqueued = await enqueue(leadId, admin.id);
      results.push({
        leadId,
        leadNo: leadNo(leadId),
        name: lead.name,
        phone: lead.phone,
        branch: lead.branch?.name ?? null,
        teamLeader: lead.teamLeader?.name ?? null,
        salesOfficer: lead.salesOfficer?.name ?? null,
        model: lead.model?.name ?? null,
        success: true,
        enqueued,
        message: enqueued ? "Enqueued for i-CROP automation" : "Already queued for i-CROP automation",
      });
    }

    const succeeded = results.filter((r) => r.success).length;
    return NextResponse.json({
      success: true,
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
