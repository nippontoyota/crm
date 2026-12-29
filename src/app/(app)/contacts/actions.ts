"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { assertRole } from "@/lib/auth";
import { createLeads, isValidPhone, normalizePhone } from "@/lib/leads";
import { fieldErrors, optionalString } from "@/lib/validation";
import type { FormState } from "@/components/ui";

const ContactSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(80),
  phone: z.string().trim().min(1, "Enter the mobile number"),
  modelId: optionalString(),
  address: optionalString(z.string().max(500)),
  pincode: optionalString(z.string().regex(/^\d{6}$/, "Enter a 6-digit pincode")),
});

function revalidate() {
  revalidateTag("lead-counts");
  revalidatePath("/contacts");
  revalidatePath("/dashboard");
}

async function parseContact(fd: FormData) {
  const parsed = ContactSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { errors: fieldErrors(parsed.error) } as const;
  const phone = normalizePhone(parsed.data.phone);
  if (!isValidPhone(phone)) return { errors: { phone: "Enter a valid 10-digit mobile number" } } as const;
  if (parsed.data.modelId) {
    const model = await prisma.carModel.findUnique({ where: { id: parsed.data.modelId }, select: { id: true } });
    if (!model) return { errors: { modelId: "Select the model" } } as const;
  }
  return { data: { ...parsed.data, phone } } as const;
}

export async function saveContact(_: FormState, fd: FormData): Promise<FormState> {
  const user = await assertRole("SALES_OFFICER");
  const result = await parseContact(fd);
  if ("errors" in result) return { fieldErrors: result.errors };
  await prisma.contact.create({
    data: {
      name: result.data.name,
      phone: result.data.phone,
      modelId: result.data.modelId ?? null,
      address: result.data.address ?? null,
      pincode: result.data.pincode ?? null,
      salesOfficerId: user.id,
    },
  });
  revalidate();
  return { ok: true, message: `${result.data.name} saved to contacts` };
}

export async function saveAndConvertContact(_: FormState, fd: FormData): Promise<FormState> {
  const user = await assertRole("SALES_OFFICER");
  const result = await parseContact(fd);
  if ("errors" in result) return { fieldErrors: result.errors };

  const me = await prisma.user.findUnique({
    where: { id: user.id },
    select: { branchId: true, teamLeaderId: true },
  });
  if (!me?.branchId) return { error: "Your account has no branch. Ask the admin to set your branch." };
  if (!me.teamLeaderId) return { error: "Your account has no Team Leader. Ask the admin to set one." };

  const now = new Date();
  const created = await createLeads(
    [{ name: result.data.name, phone: result.data.phone, source: "Walk-in", modelId: result.data.modelId ?? null }],
    {
      assignment: { mode: "none" },
      createdById: user.id,
      actor: { id: user.id, role: user.role, branchId: me.branchId },
      extra: {
        branchId: me.branchId,
        teamLeaderId: me.teamLeaderId,
        salesOfficerId: user.id,
        soStatus: "FRESH",
        soAssignedAt: now,
        address1: result.data.address ?? null,
        lastActionAt: now,
      },
    },
  );
  if (created.rejected.length) return { error: created.rejected[0].message };
  const [leadId] = created.ids;

  await prisma.contact.create({
    data: {
      name: result.data.name,
      phone: result.data.phone,
      modelId: result.data.modelId ?? null,
      address: result.data.address ?? null,
      pincode: result.data.pincode ?? null,
      salesOfficerId: user.id,
      convertedLeadId: leadId,
      convertedAt: now,
    },
  });
  revalidate();
  return { ok: true, message: `${result.data.name} added to your fresh leads` };
}

export async function deleteContact(id: string) {
  const user = await assertRole("SALES_OFFICER");
  await prisma.contact.deleteMany({ where: { id, salesOfficerId: user.id, convertedLeadId: null } });
  revalidate();
}
