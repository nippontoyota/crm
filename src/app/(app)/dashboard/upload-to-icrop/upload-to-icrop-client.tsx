"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";

type ReadyRow = {
  id: number;
  no: string;
  name: string;
  phone: string;
  source: string;
  statusLabel: string;
  statusBadge: string;
  branch: string;
  model: string;
  teamLeader: string;
  salesOfficer: string;
  qualifiedAt: string;
};

type UploadResult = { leadId: number; success: boolean; error?: string };

export function UploadToIcropClient({ rows }: { rows: ReadyRow[] }) {
  const router = useRouter();
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ tone: "success" | "error" | "info"; text: string } | null>(null);
  const [results, setResults] = useState<UploadResult[]>([]);

  const allSelected = rows.length > 0 && rows.every((r) => selected.has(r.id));
  const selectedIds = useMemo(() => rows.filter((r) => selected.has(r.id)).map((r) => r.id), [rows, selected]);

  function toggle(id: number) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleAll() {
    setSelected((prev) => {
      if (rows.every((r) => prev.has(r.id))) return new Set();
      return new Set(rows.map((r) => r.id));
    });
  }

  async function upload() {
    if (selectedIds.length === 0) {
      setMessage({ tone: "error", text: "Select at least one lead to upload." });
      return;
    }
    setLoading(true);
    setMessage(null);
    setResults([]);
    try {
      const res = await fetch("/api/icrop/upload-batch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ leadIds: selectedIds }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        batchId?: string | null;
        succeeded?: number;
        failed?: number;
        total?: number;
        results?: UploadResult[];
      };
      if (!res.ok) {
        setMessage({ tone: "error", text: data.error || "Failed to enqueue leads for i-CROP upload." });
        return;
      }
      const nextResults = Array.isArray(data.results) ? data.results : [];
      setResults(nextResults);
      const succeeded = data.succeeded ?? nextResults.filter((r) => r.success).length;
      const failed = data.failed ?? nextResults.filter((r) => !r.success).length;
      const batchNote = data.batchId ? ` (batch ${data.batchId.slice(0, 8)}…, grouped by Sales Officer)` : "";
      setMessage({
        tone: failed > 0 ? "info" : "success",
        text: `Enqueued ${succeeded} of ${data.total ?? selectedIds.length} lead(s) in one i-CROP batch${batchNote}${failed ? `, ${failed} skipped/failed` : ""}.`,
      });
      setSelected(new Set());
      router.refresh();
    } catch {
      setMessage({ tone: "error", text: "Network error while enqueuing leads for i-CROP upload." });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
        <p className="text-sm text-slate-600">
          {selectedIds.length > 0 ? <span className="font-medium text-slate-900">{selectedIds.length} selected</span> : "Select leads to enqueue for i-CROP automation."}
        </p>
        <button type="button" onClick={upload} disabled={loading || selectedIds.length === 0} className="btn-primary disabled:cursor-not-allowed disabled:opacity-60">
          {loading ? "Uploading..." : "Upload to i-CROP"}
        </button>
      </div>

      {message && (
        <div className={`mx-4 mt-4 rounded-lg px-3 py-2 text-sm ${
          message.tone === "success" ? "bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200"
          : message.tone === "error" ? "bg-red-50 text-red-700 ring-1 ring-red-200"
          : "bg-amber-50 text-amber-800 ring-1 ring-amber-200"
        }`}>
          {message.text}
        </div>
      )}

      {results.some((r) => !r.success) && (
        <div className="mx-4 mt-3 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600 ring-1 ring-slate-200">
          {results.filter((r) => !r.success).slice(0, 8).map((r) => (
            <div key={r.leadId}>Lead #{r.leadId}: {r.error || "Failed"}</div>
          ))}
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full whitespace-nowrap text-sm">
          <thead className="bg-slate-50 text-left text-xs font-medium uppercase tracking-wide text-slate-500">
            <tr>
              <th className="w-10 px-4 py-3">
                <input type="checkbox" aria-label="Select all ready leads" checked={allSelected} onChange={toggleAll} className="accent-brand-600" />
              </th>
              <th className="px-4 py-3">Lead</th>
              <th className="px-4 py-3">Source</th>
              <th className="px-4 py-3">Model</th>
              <th className="px-4 py-3">Branch</th>
              <th className="px-4 py-3">TL</th>
              <th className="px-4 py-3">Sales Officer</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Qualified at</th>
              <th className="px-4 py-3">i-CROP</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((r) => (
              <tr key={r.id} className={`hover:bg-slate-50 ${selected.has(r.id) ? "bg-brand-50/40" : ""}`}>
                <td className="px-4 py-3">
                  <input type="checkbox" aria-label={`Select ${r.no}`} checked={selected.has(r.id)} onChange={() => toggle(r.id)} className="accent-brand-600" />
                </td>
                <td className="px-4 py-3">
                  <Link href={`/leads/${r.id}`} className="font-medium text-slate-900 hover:text-brand-600">{r.name}</Link>
                  <p className="text-xs text-slate-500">{r.no} · {r.phone}</p>
                </td>
                <td className="px-4 py-3 text-slate-600">{r.source}</td>
                <td className="px-4 py-3 text-slate-600">{r.model}</td>
                <td className="px-4 py-3 text-slate-600">{r.branch}</td>
                <td className="px-4 py-3 text-slate-600">{r.teamLeader}</td>
                <td className="px-4 py-3 text-slate-600">{r.salesOfficer}</td>
                <td className="px-4 py-3">
                  <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${r.statusBadge}`}>{r.statusLabel}</span>
                </td>
                <td className="px-4 py-3 text-slate-600">{r.qualifiedAt}</td>
                <td className="px-4 py-3"><span className="inline-flex rounded-full bg-sky-50 px-2 py-0.5 text-xs font-medium text-sky-700 ring-1 ring-inset ring-sky-200">Ready</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
