import { revalidatePath, revalidateTag } from "next/cache";
import { z } from "zod";
import { authorized, finish } from "@/lib/icrop-jobs";

const callback = z.object({
  jobId: z.string().uuid(),
  leadId: z.number().int().positive().max(2147483647),
  status: z.enum(["SUCCESS", "FAILED"]),
  reference: z.string().trim().min(1).max(150).optional(),
  message: z.string().trim().min(1).max(1000).optional(),
}).strict();

export async function POST(req: Request) {
  if (!authorized(req, process.env.ICROP_WEBHOOK_TOKEN)) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const parsed = callback.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid callback", issues: parsed.error.issues }, { status: 400 });
  const status = await finish(parsed.data);
  if (status !== 200) return Response.json({ error: status === 404 ? "Unknown job or lead" : "Conflicting job state" }, { status });
  revalidateTag("lead-counts");
  revalidatePath(`/leads/${parsed.data.leadId}`);
  return Response.json({ ok: true, jobId: parsed.data.jobId, status: parsed.data.status });
}
