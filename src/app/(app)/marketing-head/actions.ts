"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { assertRole } from "@/lib/auth";
import { fieldErrors } from "@/lib/validation";
import type { FormState } from "@/components/ui";

const PlanSchema = z.object({
  fromDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Enter the from date"),
  toDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Enter the to date"),
  categoryId: z.string().min(1, "Select a category"),
  subCategoryId: z.string().min(1, "Select a sub-category"),
  t3drId: z.string().trim().min(1, "Enter the T3DR ID").max(60),
  budget: z.coerce.number().nonnegative("Enter a valid amount"),
  tkmShare: z.coerce.number().nonnegative("Enter a valid amount"),
  nipponShare: z.coerce.number().nonnegative("Enter a valid amount"),
});

export async function saveMarketingPlan(_: FormState, fd: FormData): Promise<FormState> {
  const user = await assertRole("MARKETING_BRANCH_HEAD", "ADMIN");
  if (user.role === "MARKETING_BRANCH_HEAD" && !user.branchId) {
    return { error: "Your account has no branch. Ask the admin to set it." };
  }
  const parsed = PlanSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };
  const { fromDate, toDate, categoryId, subCategoryId, t3drId, budget, tkmShare, nipponShare } = parsed.data;

  const from = new Date(fromDate + "T00:00:00Z");
  const to = new Date(toDate + "T00:00:00Z");
  if (to < from) return { fieldErrors: { toDate: "To date cannot be before From date" } };

  const sub = await prisma.marketingSubCategory.findUnique({
    where: { id: subCategoryId },
    select: { isActive: true, category: { select: { id: true, isActive: true } } },
  });
  if (!sub || !sub.isActive || !sub.category.isActive || sub.category.id !== categoryId) {
    return { fieldErrors: { subCategoryId: "Select a valid active sub-category" } };
  }

  const branchId = user.role === "ADMIN" ? String(fd.get("branchId") ?? "") : user.branchId!;
  if (user.role === "ADMIN" && !branchId) return { fieldErrors: { branchId: "Select the branch" } };

  await prisma.marketingPlan.create({
    data: {
      branchId,
      fromDate: from, toDate: to,
      categoryId, subCategoryId, t3drId,
      budget, tkmShare, nipponShare,
      createdById: user.id,
    },
  });
  revalidatePath("/marketing-head");
  return { ok: true, message: `Plan ${t3drId} saved` };
}
