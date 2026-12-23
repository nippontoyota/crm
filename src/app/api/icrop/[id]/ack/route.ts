import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { checkApiKey } from "@/lib/api-auth";

/** Called by the local fill-customer.js script once it has filled a lead's fields into i-CROP. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await checkApiKey(req);
  if (!auth.ok) return NextResponse.json({ error: auth.message }, { status: auth.status });

  const id = Number((await params).id);
  if (!Number.isInteger(id)) return NextResponse.json({ error: "Invalid lead id" }, { status: 400 });

  const lead = await prisma.lead.findUnique({ where: { id }, select: { id: true } });
  if (!lead) return NextResponse.json({ error: "Lead not found" }, { status: 404 });

  await prisma.lead.update({ where: { id }, data: { icropFilledAt: new Date() } });
  revalidatePath(`/leads/${id}`);
  return NextResponse.json({ ok: true });
}
