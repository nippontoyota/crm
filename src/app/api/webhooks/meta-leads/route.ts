import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";

/**
 * Meta Lead Ads webhook.
 *
 * GET  — verification handshake. Meta sends ?hub.mode=subscribe&hub.verify_token=…&hub.challenge=…
 *        We echo hub.challenge when the token matches META_VERIFY_TOKEN.
 * POST — leadgen events. For now we log the payload so we can see live events
 *        from Meta; the actual Lead creation (Graph API fetch + insert) will be
 *        wired in once the Page + form field mapping is confirmed.
 */

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const mode = url.searchParams.get("hub.mode");
  const token = url.searchParams.get("hub.verify_token");
  const challenge = url.searchParams.get("hub.challenge");

  const expected = process.env.META_VERIFY_TOKEN;
  if (mode === "subscribe" && expected && token === expected && challenge) {
    return new Response(challenge, { status: 200, headers: { "content-type": "text/plain" } });
  }
  return new Response("Forbidden", { status: 403 });
}

type LeadgenValue = { page_id?: string; form_id?: string; leadgen_id?: string };
type Change = { field?: string; value?: LeadgenValue };
type Entry = { changes?: Change[] };
type MetaPayload = { object?: string; entry?: Entry[] };

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as MetaPayload | null;
  console.log("[meta-leads] webhook event:", JSON.stringify(body));

  const changes = body?.entry?.flatMap((e) => e.changes ?? []) ?? [];
  const leadgenChanges = changes.filter((c) => c.field === "leadgen");

  if (leadgenChanges.length === 0) {
    await prisma.metaWebhookEvent.create({
      data: { kind: body?.object ?? "unknown", payload: (body ?? {}) as object },
    }).catch(() => {});
    return Response.json({ ok: true });
  }

  await Promise.all(leadgenChanges.map((c) =>
    prisma.metaWebhookEvent.create({
      data: {
        kind: "leadgen",
        pageId: c.value?.page_id ?? null,
        formId: c.value?.form_id ?? null,
        leadgenId: c.value?.leadgen_id ?? null,
        payload: (c.value ?? {}) as object,
      },
    }).catch(() => {}),
  ));

  return Response.json({ ok: true });
}
