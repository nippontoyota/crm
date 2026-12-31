import Link from "next/link";
import { redirect } from "next/navigation";
import type { Prisma } from "@prisma/client";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { formatDate } from "@/lib/dates";
import { PAGE_SIZE, listUrl } from "@/lib/lead-list";
import { STATUS_BADGE, STATUS_LABELS, leadNo, leadSourceLabel } from "@/lib/lead-options";
import { ROLE_LABELS } from "@/lib/roles";
import { UploadToIcropClient } from "./upload-to-icrop-client";

type SearchParams = {
  branch?: string;
  model?: string;
  readyPage?: string;
  uploadedPage?: string;
};

function pageNum(v?: string) {
  return /^[1-9]\d{0,7}$/.test(v ?? "") ? Number(v) : 1;
}

function buildWhere(params: SearchParams): Prisma.LeadWhereInput {
  const where: Prisma.LeadWhereInput = {};
  if (params.branch) where.branchId = params.branch;
  if (params.model) where.modelId = params.model;
  return where;
}

export default async function DashboardUploadToIcropPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const user = await requireUser();
  if (user.role !== "ADMIN") redirect("/dashboard");

  const params = await searchParams;
  const readyPage = pageNum(params.readyPage);
  const uploadedPage = pageNum(params.uploadedPage);
  const filterWhere = buildWhere(params);

  const readyWhere: Prisma.LeadWhereInput = {
    AND: [
      filterWhere,
      { status: { in: ["QUALIFIED", "PENDING"] } },
      { icropFilledAt: null },
    ],
  };
  const uploadedWhere: Prisma.LeadWhereInput = {
    AND: [filterWhere, { icropFilledAt: { not: null } }],
  };

  const [branches, models, readyTotal, uploadedTotal, readyLeads, uploadedLeads] =
    await Promise.all([
      prisma.branch.findMany({ where: { isActive: true }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
      prisma.carModel.findMany({ where: { isActive: true }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
      prisma.lead.count({ where: readyWhere }),
      prisma.lead.count({ where: uploadedWhere }),
      prisma.lead.findMany({
        where: readyWhere,
        orderBy: [{ qualifiedAt: "desc" }, { createdAt: "desc" }, { id: "desc" }],
        skip: (readyPage - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
        select: {
          id: true,
          name: true,
          phone: true,
          source: true,
          leadSubSource: true,
          additionalSources: true,
          status: true,
          icropFilledAt: true,
          qualifiedAt: true,
          createdAt: true,
          branch: { select: { name: true } },
          model: { select: { name: true } },
          teamLeader: { select: { name: true } },
          salesOfficer: { select: { name: true } },
        },
      }),
      prisma.lead.findMany({
        where: uploadedWhere,
        orderBy: [{ icropFilledAt: "desc" }, { id: "desc" }],
        skip: (uploadedPage - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
        select: {
          id: true,
          name: true,
          phone: true,
          source: true,
          leadSubSource: true,
          additionalSources: true,
          status: true,
          icropFilledAt: true,
          qualifiedAt: true,
          createdAt: true,
          branch: { select: { name: true } },
          model: { select: { name: true } },
          teamLeader: { select: { name: true } },
          salesOfficer: { select: { name: true } },
        },
      }),
    ]);

  const readyPages = Math.max(1, Math.ceil(readyTotal / PAGE_SIZE));
  const uploadedPages = Math.max(1, Math.ceil(uploadedTotal / PAGE_SIZE));
  const safeReadyPage = Math.min(readyPage, readyPages);
  const safeUploadedPage = Math.min(uploadedPage, uploadedPages);
  if (readyPage !== safeReadyPage || uploadedPage !== safeUploadedPage) {
    redirect(
      listUrl("/dashboard/upload-to-icrop", params as Record<string, string | undefined>, {
        readyPage: safeReadyPage > 1 ? String(safeReadyPage) : undefined,
        uploadedPage: safeUploadedPage > 1 ? String(safeUploadedPage) : undefined,
      }),
    );
  }

  const readyRows = readyLeads.map((l) => ({
    id: l.id,
    no: leadNo(l.id),
    name: l.name,
    phone: l.phone,
    source: leadSourceLabel(l.source, l.leadSubSource, l.additionalSources),
    status: l.status,
    statusLabel: STATUS_LABELS[l.status],
    statusBadge: STATUS_BADGE[l.status],
    branch: l.branch?.name ?? "—",
    model: l.model?.name ?? "—",
    teamLeader: l.teamLeader?.name ?? "—",
    salesOfficer: l.salesOfficer?.name ?? "—",
    qualifiedAt: l.qualifiedAt ? formatDate(l.qualifiedAt) : "—",
  }));

  const uploadedRows = uploadedLeads.map((l) => ({
    id: l.id,
    no: leadNo(l.id),
    name: l.name,
    phone: l.phone,
    source: leadSourceLabel(l.source, l.leadSubSource, l.additionalSources),
    status: l.status,
    statusLabel: STATUS_LABELS[l.status],
    statusBadge: STATUS_BADGE[l.status],
    branch: l.branch?.name ?? "—",
    model: l.model?.name ?? "—",
    teamLeader: l.teamLeader?.name ?? "—",
    salesOfficer: l.salesOfficer?.name ?? "—",
    qualifiedAt: l.qualifiedAt ? formatDate(l.qualifiedAt) : "—",
    uploadedAt: l.icropFilledAt ? formatDate(l.icropFilledAt) : "—",
  }));

  const baseParams = params as Record<string, string | undefined>;

  return (
    <div className="p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Upload to i-CROP</h1>
          <p className="mt-1 text-sm text-slate-500">
            Signed in as <span className="font-medium text-slate-700">{ROLE_LABELS[user.role]}</span>. Select qualified/pending leads and enqueue them for i-CROP automation.
          </p>
        </div>
      </div>

      <form className="card mt-6 flex flex-wrap items-end gap-3 p-4">
        <div>
          <label htmlFor="branch" className="mb-1 block text-sm font-medium text-slate-700">Branch</label>
          <select id="branch" name="branch" defaultValue={params.branch ?? ""} className="input w-56">
            <option value="">All branches</option>
            {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="model" className="mb-1 block text-sm font-medium text-slate-700">Model</label>
          <select id="model" name="model" defaultValue={params.model ?? ""} className="input w-56">
            <option value="">All models</option>
            {models.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        </div>
        <button type="submit" className="btn-secondary">Apply filters</button>
        {(params.branch || params.model) && (
          <Link href="/dashboard/upload-to-icrop" className="text-sm text-slate-500 hover:text-slate-800">Clear</Link>
        )}
      </form>

      <div className="card mt-6">
        <div className="border-b border-slate-200 px-4 py-4">
          <h2 className="font-semibold text-slate-900">Ready for i-CROP upload</h2>
          <p className="mt-1 text-sm text-slate-500">
            {readyTotal} lead{readyTotal === 1 ? "" : "s"} with status QUALIFIED or PENDING and not yet uploaded.
          </p>
        </div>
        {readyRows.length === 0 ? (
          <div className="px-4 py-8 text-sm text-slate-500">
            No leads ready for i-CROP upload. Leads with status <span className="font-medium text-slate-700">QUALIFIED</span> or <span className="font-medium text-slate-700">PENDING</span> that have not been uploaded yet will appear here.
          </div>
        ) : (
          <UploadToIcropClient rows={readyRows} />
        )}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 px-4 py-3 text-xs text-slate-500">
          <span>{readyTotal === 0 ? "0 leads" : `${(safeReadyPage - 1) * PAGE_SIZE + 1}–${Math.min(safeReadyPage * PAGE_SIZE, readyTotal)} of ${readyTotal} leads`}</span>
          {readyPages > 1 && (
            <div className="flex items-center gap-2">
              <span className="tabular-nums">Page {safeReadyPage} of {readyPages}</span>
              {safeReadyPage > 1 && <Link href={listUrl("/dashboard/upload-to-icrop", baseParams, { readyPage: String(safeReadyPage - 1) })} className="btn-secondary px-3 py-1 text-xs">Previous</Link>}
              {safeReadyPage < readyPages && <Link href={listUrl("/dashboard/upload-to-icrop", baseParams, { readyPage: String(safeReadyPage + 1) })} className="btn-secondary px-3 py-1 text-xs">Next</Link>}
            </div>
          )}
        </div>
      </div>

      <div className="card mt-6">
        <div className="border-b border-slate-200 px-4 py-4">
          <h2 className="font-semibold text-slate-900">Already uploaded to i-CROP</h2>
          <p className="mt-1 text-sm text-slate-500">
            {uploadedTotal} lead{uploadedTotal === 1 ? "" : "s"} with an i-CROP upload timestamp.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full whitespace-nowrap text-sm">
            <thead className="bg-slate-50 text-left text-xs font-medium uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Lead</th>
                <th className="px-4 py-3">Source</th>
                <th className="px-4 py-3">Model</th>
                <th className="px-4 py-3">Branch</th>
                <th className="px-4 py-3">TL</th>
                <th className="px-4 py-3">Sales Officer</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Qualified at</th>
                <th className="px-4 py-3">Uploaded at</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {uploadedRows.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <Link href={`/leads/${r.id}`} className="font-medium text-slate-900 hover:text-brand-600">{r.name}</Link>
                    <p className="text-xs text-slate-500">{r.no} · {r.phone}</p>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{r.source}</td>
                  <td className="px-4 py-3 text-slate-600">{r.model}</td>
                  <td className="px-4 py-3 text-slate-600">{r.branch}</td>
                  <td className="px-4 py-3 text-slate-600">{r.teamLeader}</td>
                  <td className="px-4 py-3 text-slate-600">{r.salesOfficer}</td>
                  <td className="px-4 py-3"><span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${r.statusBadge}`}>{r.statusLabel}</span></td>
                  <td className="px-4 py-3 text-slate-600">{r.qualifiedAt}</td>
                  <td className="px-4 py-3 text-slate-600">{r.uploadedAt}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {uploadedRows.length === 0 && (
            <div className="px-4 py-8 text-sm text-slate-500">No leads have been uploaded to i-CROP yet.</div>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 px-4 py-3 text-xs text-slate-500">
          <span>{uploadedTotal === 0 ? "0 leads" : `${(safeUploadedPage - 1) * PAGE_SIZE + 1}–${Math.min(safeUploadedPage * PAGE_SIZE, uploadedTotal)} of ${uploadedTotal} leads`}</span>
          {uploadedPages > 1 && (
            <div className="flex items-center gap-2">
              <span className="tabular-nums">Page {safeUploadedPage} of {uploadedPages}</span>
              {safeUploadedPage > 1 && <Link href={listUrl("/dashboard/upload-to-icrop", baseParams, { uploadedPage: String(safeUploadedPage - 1) })} className="btn-secondary px-3 py-1 text-xs">Previous</Link>}
              {safeUploadedPage < uploadedPages && <Link href={listUrl("/dashboard/upload-to-icrop", baseParams, { uploadedPage: String(safeUploadedPage + 1) })} className="btn-secondary px-3 py-1 text-xs">Next</Link>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
