"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { fromDateInput } from "@/lib/dates";
import { leadNo } from "@/lib/lead-options";
import { BookedSchema, RetailedSchema, SoFollowUpSchema, SoLostSchema } from "@/lib/lead-schemas";
import { fieldErrors } from "@/lib/validation";
import type { FormState } from "@/components/ui";

function revalidateLeads(id: number) {
  revalidatePath("/leads", "layout");
  revalidatePath("/dashboard");
  revalidatePath(`/leads/${id}`);
}

/** Admin or the Sales Officer the lead was handed to may record the SO outcome. */
async function assertSoCanAct(leadId: number) {
  const user = await getCurrentUser();
  if (!user) throw new Error("Not signed in");
  const lead = await prisma.lead.findUnique({ where: { id: leadId }, select: { id: true, salesOfficerId: true, testDriveDone: true } });
  if (!lead || !lead.salesOfficerId) throw new Error("Lead not found");
  if (user.role !== "ADMIN" && !(user.role === "SALES_OFFICER" && lead.salesOfficerId === user.id)) throw new Error("Not authorised");
  return { user, lead };
}

export async function soFollowUp(_: FormState, fd: FormData): Promise<FormState> {
  const leadId = Number(fd.get("leadId"));
  const { user } = await assertSoCanAct(leadId);
  const parsed = SoFollowUpSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };
  const { reason, remarks, nextFollowUp } = parsed.data;
  const nextFollowUpAt = fromDateInput(nextFollowUp);
  const now = new Date();

  await prisma.$transaction([
    prisma.lead.update({
      where: { id: leadId },
      data: { soStatus: "FOLLOW_UP", soReason: reason, soDetail: null, soRemarks: remarks, soNextFollowUpAt: nextFollowUpAt, soLastActionAt: now },
    }),
    prisma.leadActivity.create({ data: { leadId, userId: user.id, type: "SO_FOLLOW_UP", reason, remarks, nextFollowUpAt } }),
  ]);
  revalidateLeads(leadId);
  return { ok: true, message: `${leadNo(leadId)} saved as Follow-up` };
}

export async function soLost(_: FormState, fd: FormData): Promise<FormState> {
  const leadId = Number(fd.get("leadId"));
  const { user } = await assertSoCanAct(leadId);
  const parsed = SoLostSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };
  const { reason, detail, remarks } = parsed.data;
  const now = new Date();

  await prisma.$transaction([
    prisma.lead.update({
      where: { id: leadId },
      data: { soStatus: "LOST", soReason: reason, soDetail: detail ?? null, soRemarks: remarks, soNextFollowUpAt: null, soLastActionAt: now },
    }),
    prisma.leadActivity.create({ data: { leadId, userId: user.id, type: "SO_LOST", reason, detail, remarks } }),
  ]);
  revalidateLeads(leadId);
  return { ok: true, message: `${leadNo(leadId)} marked Lost` };
}

export async function markBooked(_: FormState, fd: FormData): Promise<FormState> {
  const leadId = Number(fd.get("leadId"));
  const { user } = await assertSoCanAct(leadId);
  const parsed = BookedSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };
  const { orderId, remarks } = parsed.data;
  const now = new Date();

  await prisma.$transaction([
    prisma.lead.update({
      where: { id: leadId },
      data: {
        soStatus: "BOOKED", orderId, bookedAt: now, soReason: null, soDetail: null, soRemarks: remarks ?? null,
        soNextFollowUpAt: null, soLastActionAt: now,
      },
    }),
    prisma.leadActivity.create({ data: { leadId, userId: user.id, type: "BOOKED", detail: `Order ID: ${orderId}`, remarks } }),
  ]);
  revalidateLeads(leadId);
  return { ok: true, message: `${leadNo(leadId)} marked Booked` };
}

export async function markRetailed(_: FormState, fd: FormData): Promise<FormState> {
  const leadId = Number(fd.get("leadId"));
  const { user } = await assertSoCanAct(leadId);
  const parsed = RetailedSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };
  const { dnNumber, remarks } = parsed.data;
  const now = new Date();

  await prisma.$transaction([
    prisma.lead.update({
      where: { id: leadId },
      data: {
        soStatus: "RETAILED", dnNumber, retailedAt: now, soReason: null, soDetail: null, soRemarks: remarks ?? null,
        soNextFollowUpAt: null, soLastActionAt: now,
      },
    }),
    prisma.leadActivity.create({ data: { leadId, userId: user.id, type: "RETAILED", detail: `DN Number: ${dnNumber}`, remarks } }),
  ]);
  revalidateLeads(leadId);
  return { ok: true, message: `${leadNo(leadId)} marked Retailed` };
}

/** Ticks (or unticks) "Test Drive Done". */
export async function toggleTestDrive(leadId: number): Promise<{ ok: boolean; message: string }> {
  const { user, lead } = await assertSoCanAct(leadId);
  const done = !lead.testDriveDone;
  const now = new Date();
  await prisma.$transaction([
    prisma.lead.update({ where: { id: leadId }, data: { testDriveDone: done, testDriveDoneAt: done ? now : null } }),
    prisma.leadActivity.create({ data: { leadId, userId: user.id, type: done ? "TEST_DRIVE_DONE" : "TEST_DRIVE_UNDONE" } }),
  ]);
  revalidateLeads(leadId);
  return { ok: true, message: done ? "Test drive marked done" : "Test drive unmarked" };
}

/**
 * Queues this lead for the local fill-customer.js automation script, which fills (but never
 * submits) this lead's Customer Detail fields into i-CROP's New Customer form.
 */
export async function requestIcropPush(leadId: number): Promise<{ ok: boolean; message: string }> {
  await assertSoCanAct(leadId);
  await prisma.lead.update({ where: { id: leadId }, data: { icropPushRequestedAt: new Date(), icropFilledAt: null } });
  revalidateLeads(leadId);
  return { ok: true, message: "Queued for i-CROP — run the automation script to fill it in" };
}
