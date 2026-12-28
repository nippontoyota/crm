import { revalidatePath, revalidateTag } from "next/cache";
import crypto from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { leadNo } from "@/lib/lead-options";
import { createLeads, isValidPhone, normalizePhone } from "@/lib/leads";

const Body = z.object({
  name: z.string().trim().min(1).max(80),
  phone: z.union([z.string(), z.number()]),
  email: z.string().trim().email().max(120).optional().or(z.literal("")),
  city: z.string().trim().max(60).optional(),
  model: z.string().trim().max(60).optional(),
  campaign: z.string().trim().max(120).optional(),
  sourceRef: z.string().trim().max(120).optional(),
  note: z.string().trim().max(1000).optional(),
});

/**
 * External lead intake for Meta, CarWale, CarDekho etc.
 * Auth: `x-api-key: <key>` (or `Authorization: Bearer <key>`), created under Settings → Lead API Keys.
 * New leads are shared among active CAC users by round robin.
 */
export async function POST(req: NextRequest) {
  const raw = req.headers.get("x-api-key") ?? req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!raw) return NextResponse.json({ error: "Missing API key" }, { status: 401 });

  const keyHash = crypto.createHash("sha256").update(raw.trim()).digest("hex");
  const apiKey = await prisma.apiKey.findUnique({ where: { keyHash } });
  if (!apiKey || !apiKey.isActive) return NextResponse.json({ error: "Invalid API key" }, { status: 401 });

  let json: unknown;
  try {
    json = await req.json();
  } catch {
    return NextResponse.json({ error: "Body must be JSON" }, { status: 400 });
  }
  const parsed = Body.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid lead", details: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`) },
      { status: 422 },
    );
  }
  const d = parsed.data;
  const phone = normalizePhone(d.phone);
  if (!isValidPhone(phone)) return NextResponse.json({ error: "phone must be a 10-digit Indian mobile number" }, { status: 422 });

  const model = d.model ? await prisma.carModel.findFirst({ where: { name: d.model } }) : null;
  const result = await createLeads(
    [{
      name: d.name, phone, email: d.email || null, city: d.city ?? null, source: apiKey.source,
      sourceRef: d.sourceRef ?? null, campaign: d.campaign ?? null, enquiryNote: d.note ?? null, modelId: model?.id ?? null,
    }],
    { assignment: { mode: "round_robin" }, actor: null },
  );
  if (result.rejected.length) {
    return NextResponse.json({ error: result.rejected[0].message }, { status: 409 });
  }
  const [id] = result.ids;
  revalidateTag("lead-counts");
  revalidatePath("/dashboard");
  await prisma.apiKey.update({ where: { id: apiKey.id }, data: { lastUsedAt: new Date() } });

  const lead = await prisma.lead.findUnique({ where: { id }, select: { duplicateOfId: true, cac: { select: { name: true } } } });
  return NextResponse.json(
    { id, leadNo: leadNo(id), assignedTo: lead?.cac?.name ?? null, duplicateOf: lead?.duplicateOfId ? leadNo(lead.duplicateOfId) : null },
    { status: 201 },
  );
}
