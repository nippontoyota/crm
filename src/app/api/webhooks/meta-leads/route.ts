import { NextRequest } from "next/server";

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

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  // Temporary: log the raw leadgen event so we can map fields before writing to the DB.
  console.log("[meta-leads] webhook event:", JSON.stringify(body));
  return Response.json({ ok: true });
}
