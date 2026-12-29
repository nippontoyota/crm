"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { prisma } from "@/lib/db";
import { Prisma } from "@prisma/client";
import { getCurrentUser } from "@/lib/auth";
import { fromDateInput } from "@/lib/dates";
import { leadNo } from "@/lib/lead-options";
import { BookedSchema, RetailedSchema, SoCancelBookingSchema, SoFollowUpSchema, SoLostSchema } from "@/lib/lead-schemas";
import { fieldErrors } from "@/lib/validation";
import { isValidPhone, normalizePhone } from "@/lib/leads";
import type { FormState } from "@/components/ui";

function revalidateLeads(id: number) {
  revalidateTag("lead-counts");
  revalidatePath("/leads", "layout");
  revalidatePath("/dashboard");
  revalidatePath(`/leads/${id}`);
}

/** Admin or the Sales Officer the lead was handed to may record the SO outcome. */
async function assertSoCanAct(leadId: number) {
  const user = await getCurrentUser();
  if (!user) throw new Error("Not signed in");
  const lead = await prisma.lead.findUnique({ where: { id: leadId }, select: { id: true, salesOfficerId: true, testDriveDone: true, soStatus: true } });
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
  const { customerName, aadhaarPhone, secondPhone, address, pincode, panCard, modelId, suffix1Id, color1Id, suffix2Id, color2Id, amount, remarks } = parsed.data;
  const normalizedAadhaarPhone = normalizePhone(aadhaarPhone);
  const phoneErrors: Record<string, string> = {};
  if (!isValidPhone(normalizedAadhaarPhone)) phoneErrors.aadhaarPhone = "Enter a valid 10-digit phone number";
  if (Object.keys(phoneErrors).length) return { fieldErrors: phoneErrors };

  const model = await prisma.carModel.findFirst({
    where: { id: modelId, isActive: true },
    select: {
      id: true,
      name: true,
      variants: {
        where: { isActive: true },
        select: { id: true, name: true, colors: { where: { isActive: true }, select: { id: true, name: true } } },
      },
    },
  });
  const errors: Record<string, string> = {};
  if (!model) return { fieldErrors: { modelId: "Select an active model" } };
  const suffix1 = model.variants.find(suffix => suffix.id === suffix1Id);
  const suffix2 = suffix2Id ? model.variants.find(suffix => suffix.id === suffix2Id) : undefined;
  const color1 = suffix1?.colors.find(color => color.id === color1Id);
  const color2 = suffix2 && color2Id ? suffix2.colors.find(color => color.id === color2Id) : undefined;
  if (!suffix1) errors.suffix1Id = "Select an active suffix under this model";
  if (suffix1 && !color1) errors.color1Id = "Select an active color under suffix 1";
  if (suffix2Id && !suffix2) errors.suffix2Id = "Select an active suffix under this model";
  if (suffix2Id === suffix1Id) errors.suffix2Id = "Suffix 2 must differ from suffix 1";
  if (color2Id && !suffix2Id) errors.color2Id = "Select suffix 2 before choosing colour 2";
  if (color2Id && suffix2 && !color2) errors.color2Id = "Select an active color under suffix 2";
  if (color1 && color2 && color1.name.trim().toLocaleLowerCase("en-US") === color2.name.trim().toLocaleLowerCase("en-US")) {
    errors.color2Id = "Colour 2 must differ from colour 1";
  }
  if (Object.keys(errors).length) return { fieldErrors: errors };

  const now = new Date();
  const amountDecimal = new Prisma.Decimal(amount);
  const detail = [
    `${model.name} ${suffix1?.name ?? ""}`.trim(),
    color1?.name,
    suffix2?.name,
    color2?.name,
    `Booking amount: ₹${amountDecimal.toFixed(2)}`,
  ].filter(Boolean).join(" · ");

  await prisma.$transaction(async tx => {
    await tx.lead.update({
      where: { id: leadId },
      data: {
        name: customerName,
        phone: normalizedAadhaarPhone,
        address1: address,
        address2: null,
        address3: null,
        modelId: model.id,
        variantId: suffix1?.id ?? null,
        soStatus: "BOOKED", bookedAt: now, soReason: null, soDetail: null, soRemarks: remarks ?? null,
        soNextFollowUpAt: null, soLastActionAt: now,
        bookingCustomerName: customerName,
        bookingAadhaarPhone: normalizedAadhaarPhone,
        bookingSecondPhone: secondPhone ?? null,
        bookingAddress: address,
        bookingPincode: pincode,
        bookingPanCard: panCard ?? null,
        bookingAmount: amountDecimal,
        bookingSecondVariantId: suffix2?.id ?? null,
        bookingColor1Id: color1?.id ?? null,
        bookingColor2Id: color2?.id ?? null,
      },
    });
    await tx.leadActivity.create({ data: { leadId, userId: user.id, type: "BOOKED", detail, remarks } });
  });
  revalidateLeads(leadId);
  return { ok: true, message: `${leadNo(leadId)} marked Booked` };
}

/** The assigned Sales Officer cancels an active booking when the customer withdraws. */
export async function cancelBooking(_: FormState, fd: FormData): Promise<FormState> {
  const leadId = Number(fd.get("leadId"));
  const { user, lead } = await assertSoCanAct(leadId);
  if (user.role !== "SALES_OFFICER") return { error: "Only the assigned Sales Officer can cancel a booking" };
  if (lead.soStatus !== "BOOKED") return { error: "This lead is not booked" };
  const parsed = SoCancelBookingSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };
  const { reason, remarks } = parsed.data;
  const now = new Date();

  await prisma.$transaction(async tx => {
    const updated = await tx.lead.updateMany({
      where: { id: leadId, soStatus: "BOOKED" },
      data: {
        soStatus: "BOOKING_CANCELLED", soReason: reason, soDetail: null, soRemarks: remarks ?? null,
        soNextFollowUpAt: null, soLastActionAt: now, bookedAt: null,
        bookingCustomerName: null, bookingAadhaarPhone: null, bookingSecondPhone: null,
        bookingAddress: null, bookingPincode: null, bookingPanCard: null, bookingAmount: null, bookingSecondVariantId: null,
        bookingColor1Id: null, bookingColor2Id: null,
      },
    });
    if (!updated.count) throw new Error("This lead is not booked");
    await tx.leadActivity.create({ data: { leadId, userId: user.id, type: "BOOKING_CANCELLED", reason, remarks } });
  });
  revalidateLeads(leadId);
  return { ok: true, message: `${leadNo(leadId)} booking cancelled` };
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

