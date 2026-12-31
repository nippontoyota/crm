import { NextResponse } from "next/server";
import { authorized, claimBatch } from "@/lib/icrop-jobs";
import { buildBatchPayload } from "@/lib/icrop-payload";

export async function POST(req: Request) {
  if (!authorized(req, process.env.ICROP_API_TOKEN)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const batch = await claimBatch();
  if (!batch) return NextResponse.json(null, { headers: { "Cache-Control": "no-store" } });

  return NextResponse.json(
    buildBatchPayload({
      jobId: batch.batchId,
      timestamp: batch.createdAt,
      items: batch.items,
    }),
    { headers: { "Cache-Control": "no-store" } },
  );
}
