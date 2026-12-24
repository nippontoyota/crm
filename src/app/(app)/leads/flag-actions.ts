"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { leadScope } from "@/lib/leads";
import type { FormState } from "@/components/ui";

export async function saveFlag(leadId: number, flagId: string | null, _: FormState, fd: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  const closing = flagId !== null;
  if (!user || (closing ? user.role !== "SALES_MANAGER" : user.role !== "CAC"))
    return { error: "You do not have permission to perform this action." };
  const value = fd.get("remark");
  const remark = typeof value === "string" ? value.trim() : "";
  if (!remark || remark.length > 1000) return { error: "Enter a remark of 1 to 1,000 characters." };
  if (!Number.isSafeInteger(leadId) || leadId <= 0 || leadId > 2147483647) return { error: "Invalid lead." };

  if (closing) {
    const result = await prisma.leadFlag.updateMany({
      where: { id: flagId, leadId, openLeadId: leadId, closedAt: null, lead: leadScope(user) },
      data: {
        openLeadId: null, closedAt: new Date(), resolution: remark,
        closedById: user.id, closedByName: user.name, closedByRole: user.role,
      },
    });
    if (!result.count) return { error: "This flag has already closed or is outside your team." };
  } else {
    try {
      await prisma.lead.update({
        where: {
          id: leadId, cacId: user.id, status: "QUALIFIED", teamLeaderId: { not: null },
          branch: { users: { some: { role: "SALES_MANAGER", isActive: true } } },
        },
        data: { flags: { create: { openLeadId: leadId, openedById: user.id, openedByName: user.name, remark } } },
        select: { id: true },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === "P2002") return { error: "This lead already has an open flag." };
        if (error.code === "P2025") return { error: "Refresh the lead to check its qualification and team assignment." };
      }
      throw error;
    }
  }

  revalidatePath("/flags");
  revalidatePath("/dashboard");
  revalidatePath("/leads", "layout");
  return { ok: true };
}
