import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { formatDateTime } from "@/lib/dates";
import { getActiveCacs } from "@/lib/lead-form-options";
import { getLatestUploadSubSourceCounts } from "@/lib/lead-source-counts";
import { leadSourceLabel } from "@/lib/lead-options";
import { PageHeader } from "@/components/page-header";
import { UploadForm } from "./upload-form";
import { UnassignedQueue } from "./unassigned-queue";

const QUEUE_PAGE_SIZE = 20;

const MODE_LABEL: Record<string, string> = {
  round_robin: "Round robin",
  equal_distribution: "Equal distribution",
  by_source: "By source",
  cac: "One CAC",
  none: "Unassigned",
};

export default async function UploadLeadsPage({ searchParams }: { searchParams: Promise<{ tab?: string; queuePage?: string }> }) {
  await requireRole("ADMIN", "SUB_ADMIN");
  const params = await searchParams;
  const tab = params.tab === "upload" ? "upload" : "unassigned";
  const requestedPage = /^[1-9]\d{0,5}$/.test(params.queuePage ?? "") ? Number(params.queuePage) : 1;
  // Exclude leads an SO added for themselves (Walk-in / Cold Call / Service Reference):
  // those already have a salesOfficerId and do NOT need CAC assignment.
  const unassignedWhere = { cacId: null, salesOfficerId: null };
  const [cacs, uploads, unassignedTotal, subSourceCounts] = await Promise.all([
    getActiveCacs(),
    tab === "upload"
      ? prisma.leadUpload.findMany({ orderBy: { createdAt: "desc" }, take: 10, include: { uploadedBy: { select: { name: true } } } })
      : Promise.resolve([]),
    prisma.lead.count({ where: unassignedWhere }),
    tab === "upload" ? getLatestUploadSubSourceCounts() : Promise.resolve({}),
  ]);
  const queuePages = Math.max(1, Math.ceil(unassignedTotal / QUEUE_PAGE_SIZE));
  const queuePage = Math.min(requestedPage, queuePages);
  const unassignedLeads = tab === "unassigned" ? await prisma.lead.findMany({
      where: unassignedWhere,
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      skip: (queuePage - 1) * QUEUE_PAGE_SIZE,
      take: QUEUE_PAGE_SIZE,
      select: { id: true, name: true, phone: true, source: true, leadSubSource: true, additionalSources: true, createdAt: true, model: { select: { name: true } } },
    }) : [];

  return (
    <div className="mx-auto max-w-[1500px]">
      <PageHeader crumb="Leads" title="Leads Assign" description="Review unassigned leads, share them with the CAC team, or upload another Excel file." />
      <div className="mt-5 flex gap-1 border-b border-slate-200" role="tablist" aria-label="Lead assignment">
        <Link href="/leads/upload" role="tab" aria-selected={tab === "unassigned"} className={`-mb-px border-b-2 px-4 py-3 text-sm font-medium ${tab === "unassigned" ? "border-brand-600 text-brand-700" : "border-transparent text-slate-500 hover:text-slate-800"}`}>
          Unassigned leads <span className={`ml-2 rounded-full px-1.5 py-0.5 text-xs tabular-nums ${tab === "unassigned" ? "bg-brand-100 text-brand-700" : "bg-slate-100 text-slate-500"}`}>{unassignedTotal.toLocaleString()}</span>
        </Link>
        <Link href="/leads/upload?tab=upload" role="tab" aria-selected={tab === "upload"} className={`-mb-px border-b-2 px-4 py-3 text-sm font-medium ${tab === "upload" ? "border-brand-600 text-brand-700" : "border-transparent text-slate-500 hover:text-slate-800"}`}>
          Upload leads
        </Link>
      </div>
      {tab === "unassigned" && <div id="unassigned">
        <UnassignedQueue
          rows={unassignedLeads.map(lead => ({
            id: lead.id,
            name: lead.name,
            phone: lead.phone,
            source: leadSourceLabel(lead.source, lead.leadSubSource, lead.additionalSources),
            model: lead.model?.name ?? null,
            createdAt: formatDateTime(lead.createdAt),
          }))}
          total={unassignedTotal}
          page={queuePage}
          pages={queuePages}
          cacs={cacs}
        />
      </div>}

      {tab === "upload" && <>
      <UploadForm cacs={cacs} subSourceCounts={subSourceCounts} />
      <div className="card mt-6 overflow-x-auto">
        <h2 className="border-b border-slate-200 px-4 py-3 font-semibold">Recent uploads</h2>
        <table className="w-full whitespace-nowrap text-sm">
          <thead className="bg-slate-50 text-left text-xs font-medium uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-3">File</th>
              <th className="px-4 py-3">Distribution</th>
              <th className="px-4 py-3">Rows</th>
              <th className="px-4 py-3">Created</th>
              <th className="px-4 py-3">Skipped</th>
              <th className="px-4 py-3">Uploaded</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {uploads.map((u) => (
              <tr key={u.id}>
                <td className="px-4 py-3 font-medium">{u.fileName}</td>
                <td className="px-4 py-3">{MODE_LABEL[u.mode] ?? u.mode}</td>
                <td className="px-4 py-3">{u.totalRows}</td>
                <td className="px-4 py-3 text-emerald-700">{u.created}</td>
                <td className="px-4 py-3 text-red-600">{u.failed || "—"}</td>
                <td className="px-4 py-3 text-slate-600">{formatDateTime(u.createdAt)} · {u.uploadedBy?.name}</td>
              </tr>
            ))}
            {uploads.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-slate-500">No uploads yet</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      </>}
    </div>
  );
}
