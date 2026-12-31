"use server";

import bcrypt from "bcryptjs";
import { revalidatePath, revalidateTag } from "next/cache";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { assertRole } from "@/lib/auth";
import { BRANCH_ROLES, CREATABLE_ROLES } from "@/lib/roles";
import { fieldErrors, optionalString } from "@/lib/validation";
import type { FormState } from "@/components/ui";

const BaseSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(80),
  email: z.string().trim().toLowerCase().email("Enter a valid email"),
  phone: optionalString(z.string().regex(/^\+?[0-9 -]{7,15}$/, "Enter a valid phone number")),
  employeeCode: optionalString(z.string().max(20)),
  branchId: optionalString(),
  teamLeaderId: optionalString(),
  rto: optionalString(z.string().max(60)),
  icropId: optionalString(z.string().max(60)),
  icropPassword: optionalString(z.string().max(120)),
});

type TeamFields = { role?: string; branchId?: string; teamLeaderId?: string; rto?: string };

/** Only the branch sales team has a branch, only Sales Officers have a Team Leader, only Team Leaders carry an RTO. */
const tidy = <T extends TeamFields>(d: T): T => ({
  ...d,
  branchId: (BRANCH_ROLES as readonly string[]).includes(d.role ?? "") ? d.branchId : undefined,
  teamLeaderId: d.role === "SALES_OFFICER" ? d.teamLeaderId : undefined,
  rto: d.role === "TEAM_LEADER" ? d.rto : undefined,
});

const requireTeam = (d: TeamFields, ctx: z.RefinementCtx) => {
  if ((BRANCH_ROLES as readonly string[]).includes(d.role ?? "") && !d.branchId)
    ctx.addIssue({ code: "custom", path: ["branchId"], message: "Select the branch" });
  if (d.role === "SALES_OFFICER" && !d.teamLeaderId)
    ctx.addIssue({ code: "custom", path: ["teamLeaderId"], message: "Select the Team Leader" });
  if (d.role === "TEAM_LEADER" && !d.rto)
    ctx.addIssue({ code: "custom", path: ["rto"], message: "Enter the RTO this Team Leader handles" });
};

const CreateSchema = BaseSchema.extend({
  role: z.enum(CREATABLE_ROLES, { message: "Select a role" }),
  password: z.string().min(8, "Password must be at least 8 characters"),
}).superRefine(requireTeam);

const UpdateSchema = BaseSchema.extend({
  id: z.string().min(1),
  role: z.enum(CREATABLE_ROLES).optional(),
}).superRefine(requireTeam);

/** Checks that need the database: the Team Leader is in the same branch, and each branch has one Sales Manager. */
async function checkTeam(d: TeamFields, selfId?: string): Promise<FormState | null> {
  if (d.role === "SALES_OFFICER" && d.teamLeaderId) {
    const tl = await prisma.user.findUnique({ where: { id: d.teamLeaderId }, select: { role: true, isActive: true, branchId: true } });
    if (!tl || tl.role !== "TEAM_LEADER" || !tl.isActive || tl.branchId !== d.branchId)
      return { fieldErrors: { teamLeaderId: "Select an active Team Leader from this branch" } };
  }
  if (d.role === "SALES_MANAGER" && d.branchId) {
    const other = await prisma.user.findFirst({
      where: { role: "SALES_MANAGER", isActive: true, branchId: d.branchId, ...(selfId ? { id: { not: selfId } } : {}) },
      select: { name: true },
    });
    if (other) return { fieldErrors: { branchId: `${other.name} is already the Sales Manager of this branch` } };
  }
  return null;
}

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

  const { password, ...data } = tidy(parsed.data);
  const teamError = await checkTeam(data);
  if (teamError) return teamError;
  try {
    await prisma.user.create({
      data: { ...data, passwordHash: await bcrypt.hash(password, 10), createdById: admin.id },
    });
  } catch (e) {
    const u = uniqueError(e);
    if (u) return u;
    throw e;
  }
  revalidateTag("lead-options");
  revalidatePath("/users");
  return { ok: true, message: `${data.name} was added` };
}

export async function updateUser(_: FormState, formData: FormData): Promise<FormState> {
  await assertRole("ADMIN");
  const target = await prisma.user.findUnique({
    where: { id: String(formData.get("id")) },
    select: { role: true, branchId: true, _count: { select: { teamMembers: { where: { isActive: true } } } } },
  });
  if (!target) return { error: "User not found" };

  // Admin accounts keep their role; other roles can be switched.
  const raw = Object.fromEntries(formData);
  if (target.role === "ADMIN") delete raw.role;
  const parsed = UpdateSchema.safeParse(raw);
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };

  const { id, role, ...data } = tidy({ ...parsed.data, role: parsed.data.role ?? target.role });
  const teamError = await checkTeam({ ...data, role }, id);
  if (teamError) return teamError;
  if (target.role === "TEAM_LEADER" && target._count.teamMembers > 0 && (role !== "TEAM_LEADER" || data.branchId !== target.branchId))
    return { error: "Move this Team Leader's Sales Officers to another Team Leader first" };
  try {
    await prisma.user.update({
      where: { id },
      data: {
        ...data,
        phone: data.phone ?? null,
        employeeCode: data.employeeCode ?? null,
        branchId: data.branchId ?? null,
        teamLeaderId: data.teamLeaderId ?? null,
        rto: data.rto ?? null,
        icropId: data.icropId ?? null,
        icropPassword: data.icropPassword ?? null,
        ...(role ? { role } : {}),
      },
    });
  } catch (e) {
    const u = uniqueError(e);
    if (u) return u;
    throw e;
  }
  revalidateTag("lead-options");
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
  revalidateTag("lead-options");
  revalidatePath("/users");
}
