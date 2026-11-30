import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { formatDateTime } from "@/lib/dates";
import { getActiveCacs } from "@/lib/lead-form-options";
import { PageHeader } from "@/components/page-header";
import { UploadForm } from "./upload-form";

const MODE_LABEL: Record<string, string> = { round_robin: "Round robin", cac: "One CAC", none: "Unassigned" };

export default async function UploadLeadsPage() {
  await requireRole("ADMIN");
  const [cacs, uploads] = await Promise.all([
    getActiveCacs(),
    prisma.leadUpload.findMany({ orderBy: { createdAt: "desc" }, take: 10, include: { uploadedBy: { select: { name: true } } } }),
  ]);

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader crumb="Leads" title="Upload leads from Excel" description="Upload an .xlsx file and choose how the leads are shared with the CAC team." />
      <UploadForm cacs={cacs} />

      <div className="card mt-6 overflow-x-auto">
        <h2 className="border-b border-slate-200 px-4 py-3 font-semibold">Recent uploads</h2>
        <table className="w-full whitespace-nowrap text-sm">
          <thead className="bg-slate-50 text-left text-xs font-medium uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-3">File</th>
              <th className="px-4 py-3">Shared by</th>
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
    </div>
  );
}
