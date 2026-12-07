"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { assertRole } from "@/lib/auth";
import { CREATABLE_ROLES } from "@/lib/roles";
import { fieldErrors, optionalString } from "@/lib/validation";
import type { FormState } from "@/components/ui";

const BaseSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(80),
  email: z.string().trim().toLowerCase().email("Enter a valid email"),
  phone: optionalString(z.string().regex(/^\+?[0-9 -]{7,15}$/, "Enter a valid phone number")),
  employeeCode: optionalString(z.string().max(20)),
  branchId: optionalString(),
});

// The CAC team is not tied to a branch.
const noBranchForCac = <T extends { role?: string; branchId?: string }>(d: T): T =>
  d.role === "CAC" ? { ...d, branchId: undefined } : d;

const requireBranchForSO = (d: { role?: string; branchId?: string }, ctx: z.RefinementCtx) => {
  if (d.role === "SALES_OFFICER" && !d.branchId) {
    ctx.addIssue({ code: "custom", path: ["branchId"], message: "Sales Officers must belong to a branch" });
  }
};

const CreateSchema = BaseSchema.extend({
  role: z.enum(CREATABLE_ROLES, { message: "Select a role" }),
  password: z.string().min(8, "Password must be at least 8 characters"),
}).superRefine(requireBranchForSO);

const UpdateSchema = BaseSchema.extend({
  id: z.string().min(1),
  role: z.enum(CREATABLE_ROLES).optional(),
}).superRefine(requireBranchForSO);

function uniqueError(e: unknown): FormState | null {
  if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
    const target = String((e.meta?.target as string[] | string | undefined) ?? "");
    if (target.includes("email")) return { fieldErrors: { email: "A user with this email already exists" } };
    if (target.includes("employeeCode")) return { fieldErrors: { employeeCode: "This employee code is already used" } };
    return { error: "This record already exists" };
  }
  return null;
}

export async function createUser(_: FormState, formData: FormData): Promise<FormState> {
  const admin = await assertRole("ADMIN");
  const parsed = CreateSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };

  const { password, ...data } = noBranchForCac(parsed.data);
  try {
    await prisma.user.create({
      data: { ...data, passwordHash: await bcrypt.hash(password, 10), createdById: admin.id },
    });
  } catch (e) {
    const u = uniqueError(e);
    if (u) return u;
    throw e;
  }
  revalidatePath("/users");
  return { ok: true, message: `${data.name} was added` };
}

export async function updateUser(_: FormState, formData: FormData): Promise<FormState> {
  await assertRole("ADMIN");
  const target = await prisma.user.findUnique({ where: { id: String(formData.get("id")) } });
  if (!target) return { error: "User not found" };

  // Admin accounts keep their role; other roles can be switched.
  const raw = Object.fromEntries(formData);
  if (target.role === "ADMIN") delete raw.role;
  const parsed = UpdateSchema.safeParse(raw);
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };

  const { id, role, ...data } = noBranchForCac({ ...parsed.data, role: parsed.data.role ?? target.role });
  try {
    await prisma.user.update({
      where: { id },
      data: {
        ...data,
        phone: data.phone ?? null,
        employeeCode: data.employeeCode ?? null,
        branchId: data.branchId ?? null,
        ...(role ? { role } : {}),
      },
    });
  } catch (e) {
    const u = uniqueError(e);
    if (u) return u;
    throw e;
  }
  revalidatePath("/users");
  return { ok: true, message: `${data.name} was updated` };
}

export async function resetPassword(_: FormState, formData: FormData): Promise<FormState> {
  await assertRole("ADMIN");
  const parsed = z
    .object({ id: z.string().min(1), password: z.string().min(8, "Password must be at least 8 characters") })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };

  await prisma.user.update({
    where: { id: parsed.data.id },
    data: { passwordHash: await bcrypt.hash(parsed.data.password, 10) },
  });
  return { ok: true, message: "Password was reset" };
}

export async function setUserActive(id: string, isActive: boolean) {
  const admin = await assertRole("ADMIN");
  if (id === admin.id) throw new Error("You cannot disable your own account");
  await prisma.user.update({ where: { id }, data: { isActive } });
  revalidatePath("/users");
}
