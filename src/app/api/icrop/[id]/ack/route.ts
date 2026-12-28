// A lead ID alone cannot distinguish a stale callback from a newer attempt.
export function POST() {
  return Response.json({ error: "Use POST /api/icrop/webhook with jobId and leadId" }, { status: 410 });
}
