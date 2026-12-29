"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { assertRole } from "@/lib/auth";

export async function markLeadNotification(id: string, _formData: FormData) {
  void _formData;
  const user = await assertRole("CAC", "SALES_OFFICER", "TEAM_LEADER");
  await prisma.leadNotification.deleteMany({ where: { id, recipientId: user.id } });
  revalidatePath("/dashboard");
  revalidatePath("/notifications");
}
