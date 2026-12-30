"use client";

import { useMemo, useState } from "react";
import { LeadCount } from "./lead-drill";

type Etbr = { e: number[]; t: number[]; b: number[]; r: number[] };
type Row = Etbr & { key: string; label: string; sub?: string; teamLeaderId: string | null };

const zero = (): Etbr => ({ e: [], t: [], b: [], r: [] });
const merge = (a: Etbr, b: Etbr): Etbr => ({ e: [...a.e, ...b.e], t: [...a.t, ...b.t], b: [...a.b, ...b.b], r: [...a.r, ...b.r] });
const pct = (n: number, d: number) => (d ? `${Math.round((n / d) * 100)}%` : "—");

const COLUMNS = [
  { k: "e", label: "Enquiry" },
  { k: "t", label: "Test drive" },
  { k: "b", label: "Booking" },
  { k: "r", label: "Retail" },
] as const;

export function SoEtbr({ rows, teamLeaders, showTlFilter, empty }: {
  rows: Row[];
  teamLeaders: { id: string; name: string; isActive: boolean }[];
  showTlFilter: boolean;
  empty: string;
}) {
  const [tl, setTl] = useState<string>(() => (showTlFilter && teamLeaders[0] ? teamLeaders[0].id : ""));
  const filtered = useMemo(() => {
    if (!showTlFilter || !tl) return rows;
    return rows.filter((r) => (r.teamLeaderId ?? "none") === tl);
  }, [rows, tl, showTlFilter]);

  const total = filtered.reduce(merge, zero());
  const subColumn = showTlFilter ? "Team Leader" : undefined;
  const cols = subColumn ? 7 : 6;

  return (
    <div className="card mt-6 overflow-x-auto">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-200 px-4 py-3">
        <h2 className="font-semibold">Sales Officer wise ETBR</h2>
        <p className="text-xs text-slate-500">Click a number to see those leads</p>
      </div>
      {showTlFilter && (
        <div className="flex items-center gap-3 border-b border-slate-200 px-4 py-3">
          <label className="text-sm font-medium text-slate-700">Filter by Team Leader:</label>
          <select value={tl} onChange={(e) => setTl(e.target.value)} className="input w-auto">
            <option value="">All ({rows.length} Sales Officers)</option>
            {teamLeaders.map((t) => (
              <option key={t.id} value={t.id}>{t.name}{t.isActive ? "" : " (disabled)"}</option>
            ))}
            <option value="none">No Team Leader</option>
          </select>
          {tl && <span className="text-xs text-slate-500">{filtered.length} shown</span>}
        </div>
      )}
      <table className="w-full whitespace-nowrap text-sm">
        <thead className="bg-slate-50 text-left text-xs font-medium uppercase tracking-wide text-slate-500">
          <tr>
            <th className="px-4 py-3">Sales Officer</th>
            {subColumn && <th className="px-4 py-3">{subColumn}</th>}
            {COLUMNS.map((c) => <th key={c.k} className="px-4 py-3 text-right">{c.label}</th>)}
            <th className="px-4 py-3 text-right" title="Retail ÷ Enquiry">Conversion</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {filtered.map((r) => (
            <tr key={r.key}>
              <td className="px-4 py-3 font-medium text-slate-900">{r.label}</td>
              {subColumn && <td className="px-4 py-3 text-slate-600">{r.sub}</td>}
              {COLUMNS.map((c) => (
                <td key={c.k} className="px-4 py-2.5 text-right">
                  <LeadCount ids={r[c.k]} title={`${r.label} · ${c.label}`} />
                </td>
              ))}
              <td className="px-4 py-3 text-right text-slate-600">{pct(r.r.length, r.e.length)}</td>
            </tr>
          ))}
          {filtered.length === 0 && (
            <tr><td colSpan={cols} className="px-4 py-8 text-center text-slate-500">{empty}</td></tr>
          )}
        </tbody>
        {filtered.length > 0 && (
          <tfoot className="border-t border-slate-200 bg-slate-50 font-semibold">
            <tr>
              <td className="px-4 py-3" colSpan={subColumn ? 2 : 1}>Total</td>
              {COLUMNS.map((c) => (
                <td key={c.k} className="px-4 py-2.5 text-right">
                  <LeadCount ids={total[c.k]} title={`Sales Officer wise ETBR · Total ${c.label}`} />
                </td>
              ))}
              <td className="px-4 py-3 text-right">{pct(total.r.length, total.e.length)}</td>
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}
