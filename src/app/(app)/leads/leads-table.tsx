"use client";

import Link from "next/link";
import { Fragment, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Flag } from "lucide-react";
import { CATEGORY_BADGE } from "@/lib/lead-options";
import { Badge, EmptyState } from "@/components/page-header";
import { AssignControl } from "./assign-control";

export type LeadRowData = {
  id: number;
  no: string;
  name: string;
  phone: string;
  source: string;
  statusLabel: string;
  statusBadge: string;
  testDriveDone: boolean;
  icropComplete: boolean;
  category: string | null;
  model: string | null;
  cac: string | null;
  salesOfficer: string | null;
  reason: string | null;
  nextFollowUp: string | null;
  overdue: boolean;
  dueToday: boolean;
  /** Received date, or the date the list is filtered on. */
  date: string;
  duplicate: boolean;
  flagged: boolean;
};

export function LeadsTable({
  groupDates, rows, showCac, selectable, cacs, emptyTitle, emptyDescription, dateLabel = "Received",
}: {
  groupDates?: boolean;
  rows: LeadRowData[];
  showCac: boolean;
  selectable: boolean;
  cacs: { id: string; name: string }[];
  emptyTitle: string;
  emptyDescription?: string;
  dateLabel?: string;
}) {
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const router = useRouter();
  const allSelected = rows.length > 0 && rows.every((r) => selected.has(r.id));

  const toggle = (id: number) =>
    setSelected((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <>
      {selectable && selected.size > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-brand-100 bg-brand-50 px-4 py-2.5">
          <p className="text-sm font-medium text-brand-800">{selected.size} selected</p>
          <AssignControl leadIds={[...selected]} cacs={cacs} onAssigned={() => setSelected(new Set())} />
        </div>
      )}
      <div className="overflow-x-auto">
        <table className="w-full whitespace-nowrap text-sm">
          <thead className="bg-slate-50 text-left text-xs font-medium uppercase tracking-wide text-slate-500">
            <tr>
              {selectable && (
                <th className="w-10 px-4 py-3">
                  <input
                    type="checkbox"
                    aria-label="Select all"
                    checked={allSelected}
                    onChange={() => setSelected(allSelected ? new Set() : new Set(rows.map((r) => r.id)))}
                    className="accent-brand-600"
                  />
                </th>
              )}
              <th className="px-4 py-3">Lead</th>
              <th className="px-4 py-3">Status</th>
              <th className="hidden px-4 py-3 md:table-cell">Source</th>
              <th className="hidden px-4 py-3 md:table-cell">Model</th>
              {showCac && <th className="hidden px-4 py-3 md:table-cell">CAC</th>}
              <th className="hidden px-4 py-3 md:table-cell">Sales Officer</th>
              <th className="hidden px-4 py-3 md:table-cell">Next follow-up</th>
              <th className="hidden px-4 py-3 md:table-cell">{dateLabel}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((r, index) => (
              <Fragment key={r.id}>
              {groupDates && (index === 0 || rows[index - 1].overdue !== r.overdue || rows[index - 1].dueToday !== r.dueToday) && (
                <tr className="bg-slate-50">
                  <th colSpan={7} className={`px-4 py-2 text-left text-xs font-semibold ${r.overdue ? "text-red-700" : "text-slate-700"}`}>
                    {r.overdue ? "Overdue" : r.dueToday ? "Today" : "Upcoming"}
                  </th>
                </tr>
              )}
              <tr
                onClick={() => router.push(`/leads/${r.id}`)}
                className={`cursor-pointer hover:bg-slate-50 ${selected.has(r.id) ? "bg-brand-50/40" : ""}`}
              >
                {selectable && (
                  <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                    <input type="checkbox" aria-label={`Select ${r.no}`} checked={selected.has(r.id)} onChange={() => toggle(r.id)} className="accent-brand-600" />
                  </td>
                )}
                <td className="px-4 py-3">
                  <Link prefetch={false} href={`/leads/${r.id}`} className="font-medium text-slate-900 hover:text-brand-600" onClick={(e) => e.stopPropagation()}>
                    {r.name}
                  </Link>
                  <p className="flex items-center gap-1.5 text-xs text-slate-500">
                    {r.no} · {r.phone}
                    {r.duplicate && (
                      <span title="Possible duplicate" className="inline-flex items-center gap-0.5 text-amber-600">
                        <AlertTriangle size={12} /> Dup
                      </span>
                    )}
                  </p>
                  {/* Mobile-only secondary info (hidden on >= md where dedicated columns are shown). */}
                  <div className="mt-1 flex flex-wrap gap-x-2 gap-y-0.5 text-xs text-slate-500 md:hidden">
                    {r.model && <span>{r.model}</span>}
                    {r.salesOfficer && <span>· SO: {r.salesOfficer}</span>}
                    {r.nextFollowUp && (
                      <span className={r.overdue ? "font-medium text-red-600" : r.dueToday ? "font-medium text-amber-700" : ""}>
                        · Next: {r.nextFollowUp}
                      </span>
                    )}
                  </div>
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-1.5">
                    <Badge className={r.statusBadge}>{r.statusLabel}</Badge>
                    {r.category && <Badge className={CATEGORY_BADGE[r.category] ?? ""}>{r.category}</Badge>}
                    {r.icropComplete && <Badge className="bg-sky-50 text-sky-800 ring-sky-200">i-CROP complete</Badge>}
                    {r.testDriveDone && <Badge className="bg-emerald-50 text-emerald-700 ring-emerald-200">✓ TD</Badge>}
                  </div>
                  {r.flagged && (
                    <span className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-brand-700">
                      <Flag size={14} /> Open flag
                    </span>
                  )}
                  {r.reason && <p className="mt-0.5 text-xs text-slate-500">{r.reason}</p>}
                </td>
                <td className="hidden px-4 py-3 text-slate-600 md:table-cell">{r.source}</td>
                <td className="hidden px-4 py-3 text-slate-600 md:table-cell">{r.model ?? "—"}</td>
                {showCac && <td className="hidden px-4 py-3 text-slate-600 md:table-cell">{r.cac ?? <span className="text-amber-600">Unassigned</span>}</td>}
                <td className="hidden px-4 py-3 text-slate-600 md:table-cell">{r.salesOfficer ?? "—"}</td>
                <td className="hidden px-4 py-3 md:table-cell">
                  {r.nextFollowUp ? (
                    <span className={r.overdue ? "font-medium text-red-600" : r.dueToday ? "font-medium text-amber-700" : "text-slate-600"}>
                      {r.nextFollowUp}
                      {r.overdue ? " · Overdue" : r.dueToday ? " · Today" : ""}
                    </span>
                  ) : (
                    <span className="text-slate-400">—</span>
                  )}
                </td>
                <td className="hidden px-4 py-3 text-slate-600 md:table-cell">{r.date}</td>
              </tr>
              </Fragment>
            ))}
          </tbody>
        </table>
        {rows.length === 0 && <EmptyState title={emptyTitle} description={emptyDescription} />}
      </div>
    </>
  );
}
