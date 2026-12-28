"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Inbox, UserRoundCheck } from "lucide-react";
import { AssignControl } from "../assign-control";

export type UnassignedLeadRow = {
  id: number;
  name: string;
  phone: string;
  source: string;
  model: string | null;
  createdAt: string;
};

export function UnassignedQueue({
  rows, total, page, pages, cacs,
}: { rows: UnassignedLeadRow[]; total: number; page: number; pages: number; cacs: { id: string; name: string }[] }) {
  const [selected, setSelected] = useState<number[]>([]);
  const router = useRouter();
  useEffect(() => setSelected([]), [page, rows]);
  const allOnPageSelected = rows.length > 0 && rows.every(row => selected.includes(row.id));
  const toggle = (id: number) => setSelected(current => current.includes(id) ? current.filter(value => value !== id) : [...current, id]);

  return (
    <section className="card mt-6 overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 px-5 py-4">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 rounded-md bg-slate-100 p-2 text-slate-600"><Inbox size={18} /></span>
          <div>
            <h2 className="font-semibold text-slate-900">Unassigned leads</h2>
            <p className="mt-1 text-sm text-slate-500">Oldest received leads appear first. Select rows to assign them to a CAC.</p>
          </div>
        </div>
        <span className="text-sm tabular-nums text-slate-500">{total.toLocaleString()} waiting</span>
      </div>

      {total === 0 ? (
        <div className="flex flex-col items-center px-5 py-10 text-center">
          <span className="rounded-full bg-slate-100 p-3 text-slate-500"><UserRoundCheck size={20} /></span>
          <p className="mt-3 font-medium text-slate-800">No leads waiting for assignment</p>
          <p className="mt-1 max-w-md text-sm text-slate-500">Leads uploaded as unassigned will appear here, ready to share with the CAC team.</p>
        </div>
      ) : <>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/70 px-5 py-3">
          <label className="flex items-center gap-2 text-sm text-slate-600">
            <input type="checkbox" checked={allOnPageSelected} onChange={() => setSelected(allOnPageSelected ? [] : rows.map(row => row.id))} className="size-4 accent-brand-600" />
            Select this page
            {selected.length > 0 && <span className="text-slate-500">· {selected.length} selected</span>}
          </label>
          <AssignControl leadIds={selected} cacs={cacs} onAssigned={() => { setSelected([]); router.refresh(); }} />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-white text-xs font-medium text-slate-500">
              <tr>
                <th className="w-10 px-5 py-3" aria-label="Select lead" />
                <th className="px-3 py-3">Lead</th>
                <th className="px-3 py-3">Source</th>
                <th className="px-3 py-3">Model</th>
                <th className="px-5 py-3 text-right">Received</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map(row => <tr key={row.id} className={selected.includes(row.id) ? "bg-brand-50/40" : "hover:bg-slate-50/70"}>
                <td className="px-5 py-3"><input type="checkbox" aria-label={`Select ${row.name}`} checked={selected.includes(row.id)} onChange={() => toggle(row.id)} className="size-4 accent-brand-600" /></td>
                <td className="px-3 py-3"><div className="font-medium text-slate-800">{row.name}</div><div className="mt-0.5 text-xs text-slate-500">{row.phone}</div></td>
                <td className="px-3 py-3 text-slate-600">{row.source}</td>
                <td className="px-3 py-3 text-slate-600">{row.model ?? "—"}</td>
                <td className="px-5 py-3 text-right tabular-nums text-slate-600">{row.createdAt}</td>
              </tr>)}
            </tbody>
          </table>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-5 py-3 text-sm text-slate-500">
          <span>Showing {(page - 1) * 20 + 1}–{Math.min(page * 20, total)} of {total.toLocaleString()}</span>
          <div className="flex items-center gap-3">
            <Link aria-disabled={page <= 1} className={`btn-secondary px-3 py-1.5 ${page <= 1 ? "pointer-events-none opacity-45" : ""}`} href={`/leads/upload?queuePage=${page - 1}#unassigned`}>Previous</Link>
            <span className="tabular-nums">{page} / {pages}</span>
            <Link aria-disabled={page >= pages} className={`btn-secondary px-3 py-1.5 ${page >= pages ? "pointer-events-none opacity-45" : ""}`} href={`/leads/upload?queuePage=${page + 1}#unassigned`}>Next</Link>
          </div>
        </div>
      </>}
    </section>
  );
}
