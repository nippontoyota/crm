"use server";

import { TL_ASSIGNED } from "@/lib/tl-assignments";
import ExcelJS from "exceljs";
import { revalidatePath, revalidateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { assertRole, getCurrentUser } from "@/lib/auth";
import { fromDateInput } from "@/lib/dates";
import { COLLECT_QUALIFIED_ADDRESS, LEAD_SOURCES, SO_LEAD_SOURCES, leadNo } from "@/lib/lead-options";
import { ContactSchema, LostSchema, PendingSchema, QualifiedSchema } from "@/lib/lead-schemas";
import { createLeads, isValidPhone, nextCacsRoundRobin, normalizePhone, type Assignment, type NewLeadInput } from "@/lib/leads";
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
      icropMemo: d.icropMemo,
      icropCategory: d.icropCategory,
      icropSource: d.icropSource,
      icropSubSource: d.icropSubSource,
      icropContact: d.icropContact,
      icropNext: d.icropNext,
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
  revalidateLeads(leadId);
  return { ok: true, message: `${leadNo(leadId)} marked Qualified` };
}

export async function markPending(_: FormState, fd: FormData): Promise<FormState> {
  const leadId = Number(fd.get("leadId"));
  const { user } = await assertCanAct(leadId);
  const parsed = PendingSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };
  const { reason, remarks, nextFollowUp } = parsed.data;
  const nextFollowUpAt = fromDateInput(nextFollowUp);
  const now = new Date();

  await prisma.$transaction([
    prisma.lead.update({
      where: { id: leadId },
      data: { status: "PENDING", pendingReason: reason, lastRemarks: remarks ?? null, nextFollowUpAt, lastActionAt: now, lostReason: null, lostDetail: null },
    }),
    prisma.leadActivity.create({ data: { leadId, userId: user.id, type: "PENDING", reason, remarks, nextFollowUpAt } }),
  ]);
  revalidateLeads(leadId);
  return { ok: true, message: `${leadNo(leadId)} marked Pending` };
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
  const user = await assertRole("ADMIN", "CAC", "MARKETING_AGENT", "SALES_OFFICER");
  const contact = ContactSchema.safeParse(Object.fromEntries(fd));
  const errors: Record<string, string> = contact.success ? {} : fieldErrors(contact.error);
  const phone = normalizePhone(fd.get("phone"));
  if (!errors.phone && !isValidPhone(phone)) errors.phone = "Enter a valid 10-digit mobile number";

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
    const [id] = await createLeads([{ ...contact.data, phone }], {
      assignment: { mode: "none" },
      createdById: user.id,
      extra: {
        ...q.data, status: "QUALIFIED", qualifiedAt: now, lastActionAt: now, salesOfficerId: user.id,
        soStatus: "FOLLOW_UP", soAssignedAt: now, soNextFollowUpAt: q.nextFollowUpAt, soRemarks: q.remarks, soLastActionAt: now,
      },
    });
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
    const [id] = await createLeads([{ ...contact.data, phone }], {
      assignment: { mode: "cac", cacId: user.id },
      createdById: user.id,
      extra: { ...q.data, status: "QUALIFIED", qualifiedAt: now, nextFollowUpAt: q.nextFollowUpAt, lastActionAt: now, lastRemarks: q.remarks },
    });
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
  const eventName = String(fd.get("eventName") ?? "").trim();
  if (isAgent && !eventName) errors.eventName = "Enter the event name";
  else if (eventName.length > 120) errors.eventName = "Keep it under 120 characters";
  if (Object.keys(errors).length || !contact.success) return { fieldErrors: errors };

  const source = isAgent ? "Marketing Agent" : contact.data.source;
  const [id] = await createLeads(
    [{ ...contact.data, source, phone, modelId: modelId ?? null, eventName: isAgent ? eventName : null }],
    { assignment, createdById: user.id },
  );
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
  ]);
  revalidateLeads(leadId);
  return { ok: true, message: `${leadNo(leadId)} handed to ${so.name}` };
}

/* ---------- Assignment (admin) ---------- */

export async function assignLeads(ids: number[], to: string): Promise<{ ok: boolean; message: string }> {
  const admin = await assertRole("ADMIN");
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
  model: "model", "car model": "model", "interested model": "model",
  campaign: "campaign",
  remarks: "enquiryNote", remark: "enquiryNote", notes: "enquiryNote", note: "enquiryNote", comments: "enquiryNote", message: "enquiryNote",
};

export type UploadResult = {
  ok?: boolean;
  error?: string;
  totalRows?: number;
  created?: number;
  duplicates?: number;
  failed?: { row: number; reason: string }[];
  unassigned?: boolean;
};

export async function uploadLeads(_: UploadResult | undefined, fd: FormData): Promise<UploadResult> {
  const admin = await assertRole("ADMIN");
  const file = fd.get("file");
  const mode = String(fd.get("mode") ?? "round_robin");
  const cacId = String(fd.get("cacId") ?? "");

  if (!(file instanceof File) || file.size === 0) return { error: "Choose an Excel file (.xlsx) to upload" };
  if (!file.name.toLowerCase().endsWith(".xlsx")) return { error: "Only .xlsx files are supported. In Excel use Save As → Excel Workbook." };
  if (file.size > 10 * 1024 * 1024) return { error: "File is larger than 10 MB" };

  let assignment: Assignment;
  if (mode === "round_robin") {
    const count = await prisma.user.count({ where: { role: "CAC", isActive: true } });
    if (count === 0) return { error: "There are no active CAC users to share leads with. Add CAC users first, or choose “Leave unassigned”." };
    assignment = { mode: "round_robin" };
  } else if (mode === "cac") {
    const cac = await prisma.user.findFirst({ where: { id: cacId, role: "CAC", isActive: true } });
    if (!cac) return { error: "Select the CAC to give these leads to" };
    assignment = { mode: "cac", cacId };
  } else assignment = { mode: "none" };

  const wb = new ExcelJS.Workbook();
  try {
    await wb.xlsx.load((await file.arrayBuffer()) as unknown as ExcelJS.Buffer);
  } catch {
    return { error: "Couldn't read this file. Make sure it is a valid .xlsx Excel file." };
  }
  const ws = wb.worksheets[0];
  if (!ws || ws.rowCount < 2) return { error: "The first sheet has no data rows" };

  const columns = new Map<number, keyof NewLeadInput | "model">();
  ws.getRow(1).eachCell((cell, col) => {
    const key = HEADER_ALIASES[cell.text.trim().toLowerCase()];
    if (key) columns.set(col, key);
  });
  const mapped = new Set(columns.values());
  if (!mapped.has("name") || !mapped.has("phone"))
    return { error: "The first row must have column headings, including “Name” and “Phone”. Download the template to see the format." };

  const models = await prisma.carModel.findMany({ select: { id: true, name: true } });
  const modelByName = new Map(models.map((m) => [m.name.toLowerCase(), m.id]));
  const sourceByName = new Map(LEAD_SOURCES.map((s) => [s.toLowerCase(), s]));

  const inputs: NewLeadInput[] = [];
  const failed: { row: number; reason: string }[] = [];
  let totalRows = 0;
  ws.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return;
    const v: Record<string, string> = {};
    columns.forEach((key, col) => (v[key] = row.getCell(col).text.trim()));
    if (Object.values(v).every((x) => !x)) return; // blank row
    totalRows++;
    if (totalRows > 5000) return;
    const phone = normalizePhone(v.phone);
    if (!v.name) return void failed.push({ row: rowNumber, reason: "Name is empty" });
    if (!v.phone) return void failed.push({ row: rowNumber, reason: "Phone is empty" });
    if (!isValidPhone(phone)) return void failed.push({ row: rowNumber, reason: `Invalid phone “${v.phone}”` });
    inputs.push({
      name: v.name.slice(0, 80),
      phone,
      email: v.email || null,
      city: v.city || null,
      source: sourceByName.get((v.source ?? "").toLowerCase()) ?? "Excel Upload",
      campaign: v.campaign || null,
      enquiryNote: v.enquiryNote || null,
      modelId: v.model ? modelByName.get(v.model.toLowerCase()) ?? null : null,
    });
  });
  if (totalRows > 5000) return { error: "A single upload can have at most 5,000 rows. Split the file and upload in parts." };
  if (inputs.length === 0) return { ok: true, totalRows, created: 0, duplicates: 0, failed };

  const upload = await prisma.leadUpload.create({
    data: { fileName: file.name, mode, totalRows, created: inputs.length, failed: failed.length, uploadedById: admin.id },
  });
  const ids = await createLeads(inputs, { assignment, createdById: admin.id, uploadId: upload.id });
  const duplicates = await prisma.lead.count({ where: { id: { in: ids }, duplicateOfId: { not: null } } });

  revalidateLeads();
  return { ok: true, totalRows, created: ids.length, duplicates, failed: failed.slice(0, 100), unassigned: mode === "none" };
}
