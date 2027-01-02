"use server";

import { TL_ASSIGNED } from "@/lib/tl-assignments";
import ExcelJS from "exceljs";
import { revalidatePath, revalidateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { assertRole, getCurrentUser } from "@/lib/auth";
import { fromDateInput } from "@/lib/dates";
import { COLLECT_QUALIFIED_ADDRESS, LEAD_SOURCES, LEGACY_TELE_IN_SUB_SOURCES, MANUAL_LEAD_SOURCES, SO_LEAD_SOURCES, TELE_IN_SUB_SOURCES, leadNo, leadSourceLabel } from "@/lib/lead-options";
import { ContactSchema, LostSchema, PendingSchema, QualifiedSchema, UsedCarSchema } from "@/lib/lead-schemas";
import { createLeads, getAssignedCacIds, isValidPhone, nextCacsRoundRobin, normalizePhone, sourceAssignmentKey, type Assignment, type NewLeadInput } from "@/lib/leads";
import { notifyTlAssignment } from "@/lib/notifications";
import { fieldErrors, optionalString } from "@/lib/validation";
import type { FormState } from "@/components/ui";

function revalidateLeads(id?: number) {
  revalidateTag("lead-counts");
  revalidatePath("/leads", "layout");
  revalidatePath("/dashboard");
  if (id) revalidatePath(`/leads/${id}`);
}

/** Admin or the CAC the lead is assigned to may update it. */
async function assertCanAct(leadId: number) {
  const user = await getCurrentUser();
  if (!user) throw new Error("Not signed in");
  const lead = await prisma.lead.findUnique({
    where: { id: leadId },
    select: { id: true, cacId: true, status: true, qualifiedAt: true, salesOfficerId: true, teamLeaderId: true },
  });
  if (!lead) throw new Error("Lead not found");
  if (user.role !== "ADMIN" && !(user.role === "CAC" && lead.cacId === user.id)) throw new Error("Not authorised");
  return { user, lead };
}

/* ---------- Qualified data validation shared by "Qualified" and CAC "Add lead" ---------- */

async function parseQualified(fd: FormData) {
  const parsed = QualifiedSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { errors: fieldErrors(parsed.error) } as const;
  const d = parsed.data;

  const [model, tl] = await Promise.all([
    prisma.carModel.findUnique({ where: { id: d.modelId }, include: { variants: { where: { isActive: true }, select: { id: true } } } }),
    prisma.user.findUnique({ where: { id: d.teamLeaderId }, select: { id: true, name: true, role: true, isActive: true, branchId: true } }),
  ]);
  const errors: Record<string, string> = {};
  if (!model) errors.modelId = "Select the model";
  else if (model.variants.length > 0 && !model.variants.some((v) => v.id === d.variantId)) errors.variantId = "Select the variant";
  if (!tl || tl.role !== "TEAM_LEADER" || !tl.isActive || tl.branchId !== d.branchId)
    errors.teamLeaderId = "Select a Team Leader from this branch";
  if (Object.keys(errors).length) return { errors } as const;

  const yes = d.tradeIn === "Replacement";
  return {
    tlName: tl!.name,
    remarks: d.remarks ?? null,
    nextFollowUpAt: fromDateInput(d.nextFollowUp),
    data: {
      modelId: d.modelId,
      variantId: d.variantId ?? null,
      customerProfile: d.customerProfile,
      leadCategory: d.leadCategory,
      customerLocation: d.customerLocation,
      nearestRto: d.nearestRto,
      purchasePlan: d.purchasePlan,
      finance: d.finance,
      testDriveType: d.testDriveType,
      tradeIn: yes ? "Yes" : d.tradeIn, // Preserve the dashboard exchange flag.
      tradeInMake: yes ? d.tradeInMake! : null,
      tradeInModel: yes ? d.tradeInModel! : null,
      tradeInYear: yes ? Number(d.tradeInYear) : null,
      tradeInKm: yes ? Number(String(d.tradeInKm).replace(/,/g, "")) : null,
      tradeInOwnership: yes ? d.tradeInOwnership ?? null : null,
      branchId: d.branchId,
      teamLeaderId: d.teamLeaderId,
      title: d.title ?? null,
      firstName: d.firstName,
      lastName: d.lastName ?? null,
      customerCategory: d.customerCategory,
      customerSubCategory1: d.customerSubCategory1,
      organizationName: d.customerCategory === "Institutional" ? d.organizationName! : null,
      ...(COLLECT_QUALIFIED_ADDRESS ? {
        address1: d.address1,
        address2: d.address2 ?? null,
        address3: d.address3 ?? null,
        geoStateId: d.geoStateId,
        geoDistrictId: d.geoDistrictId,
        geoCityId: d.geoCityId,
        geoLocationId: d.geoLocationId,
      } : {}),
    },
  } as const;
}

/* ---------- Qualified / Pending / Lost ---------- */

export async function markQualified(_: FormState, fd: FormData): Promise<FormState> {
  const leadId = Number(fd.get("leadId"));
  const { user, lead } = await assertCanAct(leadId);
  const q = await parseQualified(fd);
  if ("errors" in q) return { fieldErrors: q.errors };

  const now = new Date();
  // A new (or different) Team Leader clears any Sales Officer so the TL can pick again.
  const changedTL = lead.teamLeaderId !== q.data.teamLeaderId;
  const tlHandOff = changedTL
      ? {
          salesOfficerId: null, soStatus: null, soAssignedAt: null, soReason: null, soDetail: null, soRemarks: null,
          soNextFollowUpAt: null, soLastActionAt: null,
        }
      : {};
  await prisma.$transaction([
    prisma.lead.update({
      where: { id: leadId },
      data: {
        ...q.data,
        ...tlHandOff,
        status: "QUALIFIED",
        qualifiedAt: lead.qualifiedAt ?? now,
        nextFollowUpAt: q.nextFollowUpAt,
        lastActionAt: now,
        lastRemarks: q.remarks,
        pendingReason: null,
        lostReason: null,
        lostDetail: null,
      },
    }),
    prisma.leadActivity.create({
      data: { leadId, userId: user.id, type: "QUALIFIED", createdAt: now, reason: changedTL ? TL_ASSIGNED : null, detail: `Team Leader: ${q.tlName}`, remarks: q.remarks, nextFollowUpAt: q.nextFollowUpAt },
    }),
  ]);
  if (changedTL) await notifyTlAssignment(prisma, leadId, q.data.teamLeaderId);
  revalidateLeads(leadId);
  return { ok: true, message: `${leadNo(leadId)} marked Qualified` };
}

export async function markUsedCar(_: FormState, fd: FormData): Promise<FormState> {
  const leadId = Number(fd.get("leadId"));
  const { user, lead } = await assertCanAct(leadId);
  const parsed = UsedCarSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) } as const;
  const d = parsed.data;

  const branch = await prisma.branch.findUnique({ where: { id: d.branchId }, select: { id: true, name: true, isActive: true } });
  if (!branch || !branch.isActive) return { fieldErrors: { branchId: "Select an active branch" } } as const;

  const now = new Date();
  // Used-car leads leave the regular TL/SO pipeline. Everything under that stage is cleared out.
  const handOff = {
    teamLeaderId: null, salesOfficerId: null, soStatus: null, soAssignedAt: null, soReason: null, soDetail: null,
    soRemarks: null, soNextFollowUpAt: null, soLastActionAt: null,
  };

  await prisma.$transaction([
    prisma.lead.update({
      where: { id: leadId },
      data: {
        ...handOff,
        status: "QUALIFIED",
        qualifiedAt: lead.qualifiedAt ?? now,
        tradeIn: "Yes",
        isUsedCar: true,
        tradeInMake: d.tradeInMake,
        tradeInModel: d.tradeInModel,
        tradeInYear: Number(d.tradeInYear),
        tradeInKm: Number(String(d.tradeInKm).replace(/,/g, "")),
        tradeInOwnership: d.tradeInOwnership ?? null,
        branchId: d.branchId,
        nextFollowUpAt: null,
        lastRemarks: d.remarks ?? null,
        lastActionAt: now,
        pendingReason: null,
        lostReason: null,
        lostDetail: null,
      },
    }),
    prisma.leadActivity.create({
      data: {
        leadId, userId: user.id, type: "QUALIFIED", createdAt: now,
        detail: `Used car · ${branch.name}`,
        remarks: d.remarks ?? null,
      },
    }),
  ]);
  revalidateLeads(leadId);
  return { ok: true, message: `${leadNo(leadId)} sent to Used Cars (${branch.name})` };
}

export async function markPending(_: FormState, fd: FormData): Promise<FormState> {
  const leadId = Number(fd.get("leadId"));
  const { user, lead } = await assertCanAct(leadId);
  const parsed = PendingSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };
  const { reason, remarks, nextFollowUp } = parsed.data;
  const nextFollowUpAt = fromDateInput(nextFollowUp);
  const now = new Date();
  // A Qualified lead is already with the sales team: a pending call only reschedules the
  // CAC's follow-up. It is logged under its own type so reports don't count it as Pending.
  const qualified = lead.status === "QUALIFIED";

  await prisma.$transaction([
    prisma.lead.update({
      where: { id: leadId },
      data: qualified
        ? { lastRemarks: remarks ?? undefined, nextFollowUpAt, lastActionAt: now }
        : { status: "PENDING", pendingReason: reason, lastRemarks: remarks ?? null, nextFollowUpAt, lastActionAt: now, lostReason: null, lostDetail: null },
    }),
    prisma.leadActivity.create({ data: { leadId, userId: user.id, type: qualified ? "CAC_FOLLOW_UP" : "PENDING", reason, remarks, nextFollowUpAt } }),
  ]);
  revalidateLeads(leadId);
  return { ok: true, message: qualified ? `${leadNo(leadId)} follow-up saved. Lead stays Qualified.` : `${leadNo(leadId)} marked Pending` };
}

export async function markLost(_: FormState, fd: FormData): Promise<FormState> {
  const leadId = Number(fd.get("leadId"));
  const { user } = await assertCanAct(leadId);
  const parsed = LostSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };
  const { reason, detail, remarks } = parsed.data;
  const now = new Date();

  await prisma.$transaction([
    prisma.lead.update({
      where: { id: leadId },
      data: {
        status: "LOST", lostReason: reason, lostDetail: detail ?? null, lastRemarks: remarks ?? null,
        nextFollowUpAt: null, lastActionAt: now, pendingReason: null,
      },
    }),
    prisma.leadActivity.create({ data: { leadId, userId: user.id, type: "LOST", reason, detail, remarks } }),
  ]);
  revalidateLeads(leadId);
  return { ok: true, message: `${leadNo(leadId)} marked Lost` };
}

/* ---------- Add lead ---------- */

export async function addLead(_: FormState, fd: FormData): Promise<FormState> {
  const user = await assertRole("ADMIN", "SUB_ADMIN", "CAC", "MARKETING_AGENT", "SALES_OFFICER");
  // CAC / SO / Admin fill Title + First + Last in Customer Detail; there's no separate Customer Name
  // field, so derive the lead's display name from those three before validating Contact.
  if (!String(fd.get("name") ?? "").trim()) {
    const title = String(fd.get("title") ?? "").trim();
    const first = String(fd.get("firstName") ?? "").trim();
    const last = String(fd.get("lastName") ?? "").trim();
    const composed = [title, first, last].filter(Boolean).join(" ").trim();
    if (composed) fd.set("name", composed);
  }
  const contact = ContactSchema.safeParse(Object.fromEntries(fd));
  const errors: Record<string, string> = contact.success ? {} : fieldErrors(contact.error);
  const phone = normalizePhone(fd.get("phone"));
  if (!errors.phone && !isValidPhone(phone)) errors.phone = "Enter a valid 10-digit mobile number";
  const leadSubSource = String(fd.get("leadSubSource") ?? "");
  if (contact.success && (user.role === "ADMIN" || user.role === "SUB_ADMIN" || user.role === "CAC")) {
    // Admin / Sub-admin / CAC pick from the DB-managed Sources catalog.
    const dbSource = await prisma.source.findFirst({
      where: { name: contact.data.source, isActive: true },
      select: { id: true, subSources: { where: { isActive: true }, select: { name: true } } },
    });
    if (!dbSource) {
      errors.source = "Select a lead source";
    } else if (dbSource.subSources.length > 0) {
      const allowed = new Set(dbSource.subSources.map((s) => s.name));
      if (!allowed.has(leadSubSource)) errors.leadSubSource = "Select a sub-source";
    }
  }

  // Sales Officer: their own lead (walk-in, cold call, service reference), qualified and kept with them.
  if (user.role === "SALES_OFFICER") {
    const me = await prisma.user.findUnique({ where: { id: user.id }, select: { branchId: true, teamLeaderId: true } });
    if (!me?.branchId) return { error: "Your account has no branch. Ask the admin to set your branch." };
    if (!me.teamLeaderId) return { error: "Your account has no Team Leader. Ask the admin to set one." };
    fd.set("branchId", me.branchId);
    fd.set("teamLeaderId", me.teamLeaderId);
    if (contact.success && !(SO_LEAD_SOURCES as readonly string[]).includes(contact.data.source)) errors.source = "Select the source";
    const q = await parseQualified(fd);
    if ("errors" in q) Object.assign(errors, q.errors);
    if (Object.keys(errors).length || !contact.success || "errors" in q) return { fieldErrors: errors };

    const now = new Date();
    const result = await createLeads([{ ...contact.data, phone, leadSubSource: contact.data.source === "Tele-in" ? leadSubSource : null }], {
      assignment: { mode: "none" },
      createdById: user.id,
      actor: { id: user.id, role: user.role, branchId: me.branchId },
      extra: {
        ...q.data, status: "QUALIFIED", qualifiedAt: now, lastActionAt: now, salesOfficerId: user.id,
        soStatus: "FOLLOW_UP", soAssignedAt: now, soNextFollowUpAt: q.nextFollowUpAt, soRemarks: q.remarks, soLastActionAt: now,
      },
    });
    if (result.rejected.length) return { error: result.rejected[0].message };
    const [id] = result.ids;
    await prisma.leadActivity.create({
      data: { leadId: id, userId: user.id, type: "QUALIFIED", createdAt: now, reason: TL_ASSIGNED, detail: "Added by Sales Officer", remarks: q.remarks, nextFollowUpAt: q.nextFollowUpAt },
    });
    revalidateLeads();
    redirect(`/leads/${id}?created=1`);
  }

  // CAC: the lead is qualified right away. The Team Leader will pick a Sales Officer from under them.
  if (user.role === "CAC") {
    const q = await parseQualified(fd);
    if ("errors" in q) Object.assign(errors, q.errors);
    if (Object.keys(errors).length || !contact.success || "errors" in q) return { fieldErrors: errors };

    const now = new Date();
    const result = await createLeads([{ ...contact.data, phone }], {
      assignment: { mode: "cac", cacId: user.id },
      createdById: user.id,
      actor: { id: user.id, role: user.role, branchId: user.branchId },
      extra: { ...q.data, status: "QUALIFIED", qualifiedAt: now, nextFollowUpAt: q.nextFollowUpAt, lastActionAt: now, lastRemarks: q.remarks },
    });
    if (result.rejected.length) return { error: result.rejected[0].message };
    const [id] = result.ids;
    await prisma.leadActivity.create({
      data: { leadId: id, userId: user.id, type: "QUALIFIED", createdAt: now, reason: TL_ASSIGNED, detail: `Team Leader: ${q.tlName}`, remarks: q.remarks, nextFollowUpAt: q.nextFollowUpAt },
    });
    revalidateLeads();
    redirect(`/leads/${id}?created=1`);
  }

  // Admin / Marketing Agent: lead goes to CAC.
  const modelId = optionalString().safeParse(fd.get("modelId")).data;
  let assignment: Assignment = { mode: "round_robin" };
  if (user.role === "ADMIN") {
    const cac = String(fd.get("assignTo") ?? "round_robin");
    if (cac === "none") assignment = { mode: "none" };
    else if (cac !== "round_robin") assignment = { mode: "cac", cacId: cac };
  }
  const isAgent = user.role === "MARKETING_AGENT";
  let marketingCategoryName: string | null = null;
  let marketingSubCategoryName: string | null = null;
  let marketingPlanId: string | null = null;
  let t3drId: string | null = null;
  if (isAgent) {
    const categoryId = String(fd.get("marketingCategoryId") ?? "").trim();
    const subCategoryId = String(fd.get("marketingSubCategoryId") ?? "").trim();
    const planId = String(fd.get("marketingPlanId") ?? "").trim();
    if (!categoryId) errors.marketingCategoryId = "Select a category";
    if (!subCategoryId) errors.marketingSubCategoryId = "Select a sub-category";
    if (categoryId && subCategoryId) {
      const sub = await prisma.marketingSubCategory.findUnique({
        where: { id: subCategoryId },
        select: { name: true, isActive: true, category: { select: { id: true, name: true, isActive: true } } },
      });
      if (!sub || !sub.isActive || !sub.category.isActive || sub.category.id !== categoryId) {
        errors.marketingSubCategoryId = "Select a valid active sub-category";
      } else {
        marketingCategoryName = sub.category.name;
        marketingSubCategoryName = sub.name;
      }
    }
    if (planId && user.branchId) {
      const today = new Date();
      today.setUTCHours(0, 0, 0, 0);
      const plan = await prisma.marketingPlan.findUnique({
        where: { id: planId },
        select: { t3drId: true, branchId: true, subCategoryId: true, fromDate: true, toDate: true },
      });
      if (plan && plan.branchId === user.branchId && plan.subCategoryId === subCategoryId
          && plan.fromDate <= today && plan.toDate >= today) {
        marketingPlanId = planId;
        t3drId = plan.t3drId;
      } else {
        errors.marketingPlanId = "Select a valid active plan for today";
      }
    }
  }
  if (Object.keys(errors).length || !contact.success) return { fieldErrors: errors };

  const source = isAgent ? "Marketing Agent" : contact.data.source;
  const result = await createLeads(
    [{ ...contact.data, source, phone,
      leadSubSource: !isAgent && source === "Tele-in" ? leadSubSource : null,
      modelId: modelId ?? null,
      eventName: isAgent ? marketingSubCategoryName : null,
      marketingCategory: marketingCategoryName,
      marketingSubCategory: marketingSubCategoryName,
      marketingPlanId,
      t3drId,
    }],
    { assignment, createdById: user.id, actor: { id: user.id, role: user.role, branchId: user.branchId } },
  );
  if (result.rejected.length) return { error: result.rejected[0].message };
  const [id] = result.ids;
  revalidateLeads();
  redirect(`/leads/${id}?created=1`);
}

/* ---------- Team Leader hands the lead to one of their Sales Officers ---------- */

export async function assignSalesOfficer(leadId: number, salesOfficerId: string): Promise<{ ok: boolean; message: string }> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, message: "Not signed in" };
  if (user.role !== "TEAM_LEADER" && user.role !== "ADMIN") return { ok: false, message: "Not authorised" };
  const lead = await prisma.lead.findUnique({ where: { id: leadId }, select: { id: true, teamLeaderId: true, salesOfficerId: true, branchId: true } });
  if (!lead) return { ok: false, message: "Lead not found" };
  if (user.role === "TEAM_LEADER" && lead.teamLeaderId !== user.id) return { ok: false, message: "Not your lead" };

  const so = await prisma.user.findUnique({
    where: { id: salesOfficerId },
    select: { id: true, name: true, role: true, isActive: true, branchId: true, teamLeaderId: true },
  });
  if (!so || so.role !== "SALES_OFFICER" || !so.isActive) return { ok: false, message: "Pick an active Sales Officer" };
  if (so.branchId !== lead.branchId) return { ok: false, message: "That Sales Officer is not in this branch" };
  if (user.role === "TEAM_LEADER" && so.teamLeaderId !== user.id) return { ok: false, message: "That Sales Officer is not in your team" };

  const now = new Date();
  // A new Sales Officer gets the lead as Fresh; reassigning to the same one does nothing.
  if (lead.salesOfficerId === so.id) return { ok: true, message: `Already assigned to ${so.name}` };
  await prisma.$transaction([
    prisma.lead.update({
      where: { id: leadId },
      data: {
        salesOfficerId: so.id, soStatus: "FRESH", soAssignedAt: now,
        soReason: null, soDetail: null, soRemarks: null, soNextFollowUpAt: null, soLastActionAt: null,
      },
    }),
    prisma.leadActivity.create({ data: { leadId, userId: user.id, type: "ASSIGNED", detail: `Sales Officer: ${so.name}`, reason: so.id } }),
    // TL has acted — clear the "assign me a Sales Officer" bell for this lead.
    prisma.leadNotification.deleteMany({ where: { leadId, type: "TL_ASSIGNMENT" } }),
  ]);
  revalidateLeads(leadId);
  return { ok: true, message: `${leadNo(leadId)} handed to ${so.name}` };
}

/* ---------- Assignment (admin) ---------- */

export async function assignLeads(ids: number[], to: string): Promise<{ ok: boolean; message: string }> {
  const admin = await assertRole("ADMIN", "SUB_ADMIN");
  const leadIds = z.array(z.number().int()).min(1).max(1000).parse(ids);

  let cacIds: string[];
  if (to === "round_robin") {
    cacIds = await nextCacsRoundRobin(leadIds.length);
    if (cacIds.length === 0) return { ok: false, message: "There are no active CAC users" };
  } else {
    const cac = await prisma.user.findFirst({ where: { id: to, role: "CAC", isActive: true } });
    if (!cac) return { ok: false, message: "Select an active CAC" };
    cacIds = leadIds.map(() => cac.id);
  }

  const now = new Date();
  await prisma.$transaction(
    leadIds.flatMap((leadId, i) => [
      prisma.lead.update({ where: { id: leadId }, data: { cacId: cacIds[i], assignedAt: now } }),
      prisma.leadActivity.create({
        data: { leadId, userId: admin.id, type: "ASSIGNED", detail: to === "round_robin" ? "Round robin" : "Manual", reason: cacIds[i] },
      }),
    ]),
  );
  revalidateLeads();
  return { ok: true, message: `${leadIds.length} lead${leadIds.length > 1 ? "s" : ""} assigned` };
}

/* ---------- Excel upload (admin) ---------- */

const HEADER_ALIASES: Record<string, keyof NewLeadInput | "model"> = {
  name: "name", "customer name": "name", "full name": "name",
  phone: "phone", mobile: "phone", "mobile number": "phone", "phone number": "phone", contact: "phone", "contact number": "phone",
  email: "email", "email id": "email",
  city: "city", location: "city",
  source: "source", "lead source": "source",
  "sub-source": "leadSubSource", "sub source": "leadSubSource", subsource: "leadSubSource", "lead sub source": "leadSubSource", "lead sub-source": "leadSubSource",
  model: "model", "car model": "model", "interested model": "model",
  campaign: "campaign",
  remarks: "enquiryNote", remark: "enquiryNote", notes: "enquiryNote", note: "enquiryNote", comments: "enquiryNote", message: "enquiryNote",
};

type ParsedUploadRow = {
  row: number;
  input: NewLeadInput;
  modelName: string | null;
  sourceAdjustedFrom?: string;
  sourceAdjustedSubSourceFrom?: string | null;
  existingLeadId?: number;
  receivedAt?: string;
  duplicateMatch?: UploadDuplicateMatch;
};

export type UploadDuplicateMatch = {
  kind: "lead" | "upload_row";
  key: string;
  row: number;
  leadNo?: string;
  name: string;
  phone: string;
  source: string;
  leadSubSource?: string | null;
  additionalSources?: string[];
  existingLeadOutcome?: "LOST" | "RETAILED";
  existingLeadNo?: string;
  city?: string | null;
  modelName?: string | null;
  createdAt?: string;
  cacName?: string | null;
  branchName?: string | null;
  salesOfficerName?: string | null;
};

type ParsedUpload = {
  fileName: string;
  totalRows: number;
  rows: ParsedUploadRow[];
  failed: { row: number; reason: string }[];
  existingUnassignedCount: number;
};

export type UploadPreviewResult = {
  ok?: boolean;
  error?: string;
  previewToken: string;
  fileName?: string;
  totalRows?: number;
  rows?: ParsedUploadRow[];
  failed?: { row: number; reason: string }[];
  existingUnassignedCount?: number;
};

export type UploadResult = {
  ok?: boolean;
  error?: string;
  previewToken: string;
  fileName?: string;
  totalRows?: number;
  created?: number;
  duplicates?: number;
  failed?: { row: number; reason: string }[];
  unassigned?: boolean;
  sourceAdjusted?: number;
  assignedExisting?: number;
  duplicateAccepted?: number;
  duplicateRejected?: number;
  blockedByDuplicatePolicy?: number;
  needsReview?: boolean;
};

async function parseUploadFile(fileValue: FormDataEntryValue | null, includeUnassigned = false): Promise<{ parsed: ParsedUpload } | { error: string }> {
  if (!(fileValue instanceof File) || fileValue.size === 0) return { error: "Choose an Excel file (.xlsx) to upload" };
  if (!fileValue.name.toLowerCase().endsWith(".xlsx")) return { error: "Only .xlsx files are supported. In Excel use Save As → Excel Workbook." };
  if (fileValue.size > 10 * 1024 * 1024) return { error: "File is larger than 10 MB" };

  const wb = new ExcelJS.Workbook();
  try {
    await wb.xlsx.load((await fileValue.arrayBuffer()) as unknown as ExcelJS.Buffer);
  } catch {
    return { error: "Couldn't read this file. Make sure it is a valid .xlsx Excel file." };
  }
  const ws = wb.worksheets[0];
  if (!ws || (ws.rowCount < 2 && !includeUnassigned)) return { error: "The first sheet has no data rows" };

  const columns = new Map<number, keyof NewLeadInput | "model">();
  ws.getRow(1).eachCell((cell, col) => {
    const key = HEADER_ALIASES[cell.text.trim().toLowerCase()];
    if (key) columns.set(col, key);
  });
  const mapped = new Set(columns.values());
  if (!mapped.has("name") || !mapped.has("phone"))
    return { error: "The first row must have column headings, including “Name” and “Phone”. Download the template to see the format." };

  const [models, dbSources, dbSubSources] = await Promise.all([
    prisma.carModel.findMany({ select: { id: true, name: true } }),
    prisma.source.findMany({ where: { isActive: true }, select: { name: true } }),
    prisma.subSource.findMany({ where: { isActive: true, source: { isActive: true } }, select: { name: true, source: { select: { name: true } } } }),
  ]);
  const modelByName = new Map(models.map((model) => [model.name.toLowerCase(), model]));
  const sourceByName = new Map(LEAD_SOURCES.map((source) => [source.toLowerCase(), source]));
  const subSourceByName = new Map(TELE_IN_SUB_SOURCES.map(source => [source.toLowerCase(), source]));
  /** Admin-managed sources from Settings → Sources. If empty, DB-source validation is skipped. */
  const dbSourceByName = new Map(dbSources.map(s => [s.name.toLocaleLowerCase("en-US"), s.name]));
  const dbSubByName = new Map<string, { name: string; sourceName: string }>(
    dbSubSources.map(sub => [sub.name.toLocaleLowerCase("en-US"), { name: sub.name, sourceName: sub.source.name }]),
  );
  const rows: ParsedUploadRow[] = [];
  const failed: { row: number; reason: string }[] = [];
  let totalRows = 0;

  ws.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return;
    const values: Record<string, string> = {};
    columns.forEach((key, col) => (values[key] = row.getCell(col).text.trim()));
    if (Object.values(values).every(value => !value)) return;
    totalRows++;
    if (totalRows > 5000) return;
    const phone = normalizePhone(values.phone);
    if (!values.name) return void failed.push({ row: rowNumber, reason: "Name is empty" });
    if (!values.phone) return void failed.push({ row: rowNumber, reason: "Phone is empty" });
    if (!isValidPhone(phone)) return void failed.push({ row: rowNumber, reason: `Invalid phone “${values.phone}”` });
    const rawSource = (values.source ?? "").toLowerCase();
    const rawSubSource = (values.leadSubSource ?? "").toLowerCase();
    // Admin-managed Source/SubSource (Settings → Sources) wins. We only enforce the DB match when the admin has set any up.
    if (dbSourceByName.size && values.source) {
      if (!dbSourceByName.has(rawSource)) {
        return void failed.push({ row: rowNumber, reason: `Source "${values.source}" is not configured in Settings → Sources. Add it there or correct the spelling.` });
      }
      if (values.leadSubSource) {
        const sub = dbSubByName.get(rawSubSource);
        if (!sub) return void failed.push({ row: rowNumber, reason: `Sub-source "${values.leadSubSource}" is not configured in Settings → Sources.` });
        if (sub.sourceName.toLocaleLowerCase("en-US") !== rawSource) {
          return void failed.push({ row: rowNumber, reason: `Sub-source "${values.leadSubSource}" belongs to "${sub.sourceName}", not "${values.source}".` });
        }
      }
    }
    // When the admin has configured Sources in Settings → Sources, trust the Excel row as-is
    // (the DB-match check above already validated the source/sub-source). The legacy inference below
    // only kicks in for installs with no DB catalog, where names like CARDEKHO used to be bucketed
    // under Tele-in.
    let source: string;
    let leadSubSource: string | null;
    if (dbSourceByName.size) {
      source = dbSourceByName.get(rawSource) ?? values.source ?? "Excel Upload";
      leadSubSource = values.leadSubSource ? (dbSubByName.get(rawSubSource)?.name ?? values.leadSubSource) : null;
    } else {
      const inferredSubSource = subSourceByName.get(rawSource) ?? LEGACY_TELE_IN_SUB_SOURCES[rawSource];
      leadSubSource = inferredSubSource ?? subSourceByName.get(rawSubSource) ?? null;
      const explicitSource = sourceByName.get(rawSource);
      source = inferredSubSource || leadSubSource
        ? "Tele-in"
        : explicitSource ?? (!mapped.has("source") ? "Tele-in" : "Excel Upload");
      if (source === "Tele-in" && !leadSubSource)
        return void failed.push({ row: rowNumber, reason: "Choose a Sub-source for Tele-in leads" });
    }
    const model = values.model ? modelByName.get(values.model.toLowerCase()) : undefined;
    rows.push({
      row: rowNumber,
      modelName: values.model || null,
      input: {
        name: values.name.slice(0, 80),
        phone,
        email: values.email || null,
        city: values.city || null,
        source,
        leadSubSource: source === "Tele-in" ? leadSubSource : null,
        campaign: values.campaign || null,
        enquiryNote: values.enquiryNote || null,
        modelId: model?.id ?? null,
      },
    });
  });
  if (totalRows > 5000) return { error: "A single upload can have at most 5,000 rows. Split the file and upload in parts." };
  if (rows.length) {
    const existing = await prisma.lead.findMany({
      where: { phone: { in: [...new Set(rows.map(row => row.input.phone))] } },
      select: {
        id: true, name: true, phone: true, source: true, leadSubSource: true, additionalSources: true, city: true, createdAt: true,
        status: true, soStatus: true,
        model: { select: { name: true } },
        cac: { select: { name: true } },
        branch: { select: { name: true } },
        salesOfficer: { select: { name: true } },
      },
      orderBy: { id: "desc" },
    });
    const existingByPhone = new Map<string, (typeof existing)[number]>();
    for (const lead of existing) if (!existingByPhone.has(lead.phone)) existingByPhone.set(lead.phone, lead);
    const previousUploadRowByPhone = new Map<string, ParsedUploadRow>();
    const primarySourceByPhone = new Map<string, { source: string; leadSubSource: string | null }>();
    const allSourcesByPhone = new Map<string, Set<string>>();
    for (const lead of existingByPhone.values()) {
      const primarySource = leadSourceLabel(lead.source, lead.leadSubSource);
      primarySourceByPhone.set(lead.phone, { source: lead.source, leadSubSource: lead.leadSubSource });
      allSourcesByPhone.set(lead.phone, new Set([primarySource, ...lead.additionalSources]));
    }
    const priorOutcome = (lead: (typeof existing)[number] | undefined): "LOST" | "RETAILED" | undefined => {
      if (!lead) return undefined;
      if (lead.soStatus === "RETAILED") return "RETAILED";
      if (lead.status === "LOST" || lead.soStatus === "LOST" || lead.soStatus === "BOOKING_CANCELLED") return "LOST";
      return undefined;
    };
    for (const row of rows) {
      const previousUploadRow = previousUploadRowByPhone.get(row.input.phone);
      const existingLead = existingByPhone.get(row.input.phone);
      if (previousUploadRow) {
        row.duplicateMatch = {
          kind: "upload_row", key: `upload:${previousUploadRow.row}`, row: previousUploadRow.row, name: previousUploadRow.input.name,
          phone: previousUploadRow.input.phone, source: previousUploadRow.input.source,
          leadSubSource: previousUploadRow.input.leadSubSource, city: previousUploadRow.input.city,
          modelName: previousUploadRow.modelName, additionalSources: previousUploadRow.input.additionalSources,
          existingLeadOutcome: priorOutcome(existingLead) ?? previousUploadRow.duplicateMatch?.existingLeadOutcome,
          existingLeadNo: existingLead ? leadNo(existingLead.id) : previousUploadRow.duplicateMatch?.existingLeadNo,
        };
      } else if (existingLead) {
        row.duplicateMatch = {
          kind: "lead", key: `lead:${existingLead.id}`, row: row.row, leadNo: leadNo(existingLead.id), name: existingLead.name,
          phone: existingLead.phone, source: existingLead.source, leadSubSource: existingLead.leadSubSource,
          city: existingLead.city, modelName: existingLead.model?.name ?? null,
          additionalSources: existingLead.additionalSources,
          existingLeadOutcome: priorOutcome(existingLead), existingLeadNo: leadNo(existingLead.id),
          createdAt: existingLead.createdAt.toISOString(), cacName: existingLead.cac?.name ?? null,
          branchName: existingLead.branch?.name ?? null, salesOfficerName: existingLead.salesOfficer?.name ?? null,
        };
      }
      const uploadedSourceLabel = leadSourceLabel(row.input.source, row.input.leadSubSource);
      let primarySource = primarySourceByPhone.get(row.input.phone);
      if (!primarySource) {
        primarySource = { source: row.input.source, leadSubSource: row.input.leadSubSource ?? null };
        primarySourceByPhone.set(row.input.phone, primarySource);
      }
      const primarySourceLabel = leadSourceLabel(primarySource.source, primarySource.leadSubSource);
      const allSources = allSourcesByPhone.get(row.input.phone) ?? new Set([primarySourceLabel]);
      allSources.add(uploadedSourceLabel);
      if (uploadedSourceLabel.toLocaleUpperCase("en-US") !== primarySourceLabel.toLocaleUpperCase("en-US")) {
        row.sourceAdjustedFrom = row.input.source;
        row.sourceAdjustedSubSourceFrom = row.input.leadSubSource;
      }
      row.input.source = primarySource.source;
      row.input.leadSubSource = primarySource.leadSubSource;
      row.input.additionalSources = [...allSources].filter(source => source.toLocaleUpperCase("en-US") !== primarySourceLabel.toLocaleUpperCase("en-US"));
      allSourcesByPhone.set(row.input.phone, allSources);
      previousUploadRowByPhone.set(row.input.phone, row);
    }
  }
  let existingUnassignedCount = 0;
  if (includeUnassigned) {
    const existingRows = await prisma.lead.findMany({
      where: { cacId: null },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      select: {
        id: true, name: true, phone: true, email: true, city: true, source: true, leadSubSource: true, additionalSources: true,
        campaign: true, enquiryNote: true, createdAt: true, model: { select: { id: true, name: true } },
      },
    });
    existingUnassignedCount = existingRows.length;
    rows.unshift(...existingRows.map(lead => ({
      row: -lead.id,
      existingLeadId: lead.id,
      receivedAt: lead.createdAt.toISOString(),
      modelName: lead.model?.name ?? null,
      input: {
        name: lead.name, phone: lead.phone, email: lead.email, city: lead.city, source: lead.source,
        leadSubSource: lead.leadSubSource, additionalSources: lead.additionalSources,
        campaign: lead.campaign, enquiryNote: lead.enquiryNote, modelId: lead.model?.id ?? null,
      },
    })));
  }
  return { parsed: { fileName: fileValue.name, totalRows, rows, failed, existingUnassignedCount } };
}

export async function previewUploadLeads(_: UploadPreviewResult | undefined, fd: FormData): Promise<UploadPreviewResult> {
  await assertRole("ADMIN", "SUB_ADMIN");
  const previewToken = String(fd.get("previewToken") ?? "");
  const includeUnassigned = String(fd.get("includeUnassigned") ?? "") === "true";
  const result = await parseUploadFile(fd.get("file"), includeUnassigned);
  if ("error" in result) return { error: result.error, previewToken };
  return { ok: true, previewToken, ...result.parsed };
}

export async function uploadLeads(_: UploadResult | undefined, fd: FormData): Promise<UploadResult> {
  const admin = await assertRole("ADMIN", "SUB_ADMIN");
  const previewToken = String(fd.get("previewToken") ?? "");
  const includeUnassigned = String(fd.get("includeUnassigned") ?? "") === "true";
  const result = await parseUploadFile(fd.get("file"), includeUnassigned);
  if ("error" in result) return { error: result.error, previewToken };
  const { fileName, totalRows, rows, failed } = result.parsed;
  const existingRows = rows.filter(row => row.existingLeadId !== undefined);
  const fileRows = rows.filter(row => row.existingLeadId === undefined);
  let duplicateDecisions: Record<string, "accept" | "reject">;
  try {
    const parsedDecisions: unknown = JSON.parse(String(fd.get("duplicateDecisions") ?? "{}"));
    if (!parsedDecisions || typeof parsedDecisions !== "object" || Array.isArray(parsedDecisions)) throw new Error("invalid decisions");
    duplicateDecisions = {};
    for (const [row, decision] of Object.entries(parsedDecisions)) {
      if (decision !== "accept" && decision !== "reject") throw new Error("invalid decision");
      duplicateDecisions[row] = decision;
    }
  } catch {
    return { error: "Review each duplicate row and choose Accept or Reject before uploading.", previewToken };
  }
  let duplicateSnapshot: Record<string, string>;
  try {
    const parsedSnapshot: unknown = JSON.parse(String(fd.get("duplicateSnapshot") ?? "{}"));
    if (!parsedSnapshot || typeof parsedSnapshot !== "object" || Array.isArray(parsedSnapshot)) throw new Error("invalid snapshot");
    duplicateSnapshot = {};
    for (const [row, matchKey] of Object.entries(parsedSnapshot)) {
      if (typeof matchKey !== "string") throw new Error("invalid snapshot");
      duplicateSnapshot[row] = matchKey;
    }
  } catch {
    return { error: "Refresh the duplicate review before uploading.", previewToken, needsReview: true };
  }
  const duplicateRows = fileRows.filter(row => row.duplicateMatch);
  const needsReview = duplicateRows.some(row => !duplicateDecisions[String(row.row)] || duplicateSnapshot[String(row.row)] !== row.duplicateMatch?.key);
  if (needsReview) {
    return {
      error: "New or changed duplicate matches were found. Refresh the review and decide each duplicate before uploading.",
      previewToken,
      needsReview: true,
    };
  }
  const duplicateRejected = duplicateRows.filter(row => duplicateDecisions[String(row.row)] === "reject").length;
  const duplicateAccepted = duplicateRows.length - duplicateRejected;
  const acceptedFileRows = fileRows.filter(row => !row.duplicateMatch || duplicateDecisions[String(row.row)] === "accept");
  const inputs = acceptedFileRows.map(row => row.input);
  const sourceAdjusted = acceptedFileRows.filter(row => row.sourceAdjustedFrom).length;
  if (inputs.length === 0 && existingRows.length === 0)
    return { ok: true, previewToken, fileName, totalRows, created: 0, duplicates: 0, failed, sourceAdjusted, duplicateAccepted, duplicateRejected };

  const mode = String(fd.get("mode") ?? "round_robin");
  const cacId = String(fd.get("cacId") ?? "");
  const activeCacs = await prisma.user.findMany({ where: { role: "CAC", isActive: true }, select: { id: true } });
  const activeCacIds = new Set(activeCacs.map(cac => cac.id));
  let assignment: Assignment;
  if (mode === "round_robin") {
    if (activeCacs.length === 0) return { error: "There are no active CAC users to share leads with. Add CAC users first, or choose “Leave unassigned”.", previewToken };
    assignment = { mode: "round_robin" };
  } else if (mode === "equal_distribution") {
    let selectedIds: unknown;
    try { selectedIds = JSON.parse(String(fd.get("poolCacIds") ?? "[]")); } catch { return { error: "Choose an active CAC pool", previewToken }; }
    if (!Array.isArray(selectedIds) || selectedIds.length === 0 || selectedIds.some(id => typeof id !== "string" || !activeCacIds.has(id)))
      return { error: "Choose one or more active CACs for the distribution pool", previewToken };
    assignment = { mode: "equal_distribution", cacIds: [...new Set(selectedIds as string[])] };
  } else if (mode === "by_source") {
    const fallbackCacId = String(fd.get("fallbackCacId") ?? "");
    if (!activeCacIds.has(fallbackCacId)) return { error: "Select an active fallback CAC", previewToken };
    let rawMappings: unknown;
    try { rawMappings = JSON.parse(String(fd.get("sourceMappings") ?? "[]")); } catch { return { error: "Review the source CAC pools and try again", previewToken }; }
    if (!Array.isArray(rawMappings)) return { error: "Review the source CAC pools and try again", previewToken };
    // Accept any source / sub-source that actually appears in the uploaded file (ignore rows that match an existing lead).
    const fileSources = new Map<string, Set<string>>();
    for (const row of rows) {
      if (row.existingLeadId) continue;
      const src = row.input.source?.trim();
      if (!src) continue;
      if (!fileSources.has(src)) fileSources.set(src, new Set());
      const sub = row.input.leadSubSource?.trim();
      if (sub) fileSources.get(src)!.add(sub);
    }
    const sourcePools: Record<string, string[]> = {};
    for (const item of rawMappings) {
      if (!item || typeof item !== "object") return { error: "Review the source CAC pools and try again", previewToken };
      const source = String(item.source ?? "");
      const rawSubSources = item.leadSubSources;
      const rawCacIds = item.cacIds;
      if (!source) continue;
      if (!fileSources.has(source)) return { error: `Source "${source}" is not in the uploaded file`, previewToken };
      if (!Array.isArray(rawCacIds) || rawCacIds.length === 0 || rawCacIds.some(id => typeof id !== "string" || !activeCacIds.has(id)))
        return { error: `Choose one or more active CACs for the ${source} pool`, previewToken };
      const cacPool = [...new Set(rawCacIds as string[])];
      if (Array.isArray(rawSubSources) && rawSubSources.length > 0) {
        const subsInFile = fileSources.get(source)!;
        for (const value of rawSubSources) {
          if (typeof value !== "string" || !subsInFile.has(value))
            return { error: `Sub-source "${value}" is not in the uploaded file under ${source}`, previewToken };
        }
        for (const leadSubSource of [...new Set(rawSubSources as string[])]) {
          const key = sourceAssignmentKey(source, leadSubSource);
          if (Object.hasOwn(sourcePools, key)) return { error: `${leadSubSource} is already mapped to another source pool`, previewToken };
          sourcePools[key] = cacPool;
        }
      } else {
        const key = sourceAssignmentKey(source);
        if (Object.hasOwn(sourcePools, key)) return { error: `${source} is mapped more than once`, previewToken };
        sourcePools[key] = cacPool;
      }
    }
    assignment = { mode: "by_source", sourcePools, fallbackCacId };
  } else if (mode === "cac") {
    if (!activeCacIds.has(cacId)) return { error: "Select the CAC to give these leads to", previewToken };
    assignment = { mode: "cac", cacId };
  } else if (mode === "none") {
    if (existingRows.length) return { error: "Choose a CAC assignment method to include existing unassigned leads", previewToken };
    assignment = { mode: "none" };
  } else {
    return { error: "Choose a valid lead assignment option", previewToken };
  }

  const assignmentOrderRows = [...existingRows, ...acceptedFileRows];
  const assignedIds = await getAssignedCacIds(assignmentOrderRows.map(row => row.input), assignment);
  const existingAssignmentIds = assignedIds.slice(0, existingRows.length);
  const newAssignmentIds = assignedIds.slice(existingRows.length);
  const createdRemarks = acceptedFileRows.map(row => {
    const outcome = row.duplicateMatch?.existingLeadOutcome;
    if (!outcome) return null;
    const leadNumber = row.duplicateMatch?.existingLeadNo;
    const label = outcome === "RETAILED" ? "Retailed" : "Lost";
    return `${leadNumber ? `Matching lead ${leadNumber}` : "Matching lead"} was previously marked ${label}.`;
  });
  const createdResult = await createLeads(inputs, {
    assignment,
    createdById: admin.id,
    actor: { id: admin.id, role: admin.role, branchId: admin.branchId },
    uploadRecord: inputs.length ? { fileName, mode, totalRows, created: inputs.length, failed: failed.length, uploadedById: admin.id } : undefined,
    matchExistingSource: true,
    assignedCacIds: newAssignmentIds,
    createdRemarks,
  });
  const ids = createdResult.ids;
  const blocked = createdResult.rejected.map(rejection => ({
    row: acceptedFileRows[rejection.index].row,
    reason: rejection.message,
  }));

  let assignedExisting = 0;
  if (existingRows.length) {
    const now = new Date();
    await prisma.$transaction(async tx => {
      for (let index = 0; index < existingRows.length; index++) {
        const leadId = existingRows[index].existingLeadId!;
        const cacId = existingAssignmentIds[index];
        if (!cacId) continue;
        const updated = await tx.lead.updateMany({ where: { id: leadId, cacId: null }, data: { cacId, assignedAt: now } });
        if (!updated.count) continue;
        assignedExisting++;
        await tx.leadActivity.create({
          data: {
            leadId, userId: admin.id, type: "ASSIGNED", reason: cacId,
            detail: assignment.mode === "round_robin" ? "Round robin"
              : assignment.mode === "equal_distribution" ? "Equal distribution"
              : assignment.mode === "by_source" ? `Source: ${existingRows[index].input.source}${existingRows[index].input.leadSubSource ? ` · ${existingRows[index].input.leadSubSource}` : ""}`
              : "Manual",
          },
        });
      }
    }, { maxWait: 10_000, timeout: 120_000 });
  }
  const duplicates = await prisma.lead.count({ where: { id: { in: ids }, duplicateOfId: { not: null } } });

  revalidateLeads();
  return {
    ok: true, previewToken, fileName, totalRows, created: ids.length, duplicates,
    failed: [...failed, ...blocked].slice(0, 100), unassigned: mode === "none",
    sourceAdjusted, assignedExisting, duplicateAccepted, duplicateRejected,
    blockedByDuplicatePolicy: blocked.length,
  };
}
