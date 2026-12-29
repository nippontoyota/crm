"use client";

import { useMemo, useState } from "react";
import { LeadCount } from "./lead-drill";

type Lead = {
  id: number;
  salesOfficerId: string | null;
  modelName: string | null;
  source: string;
  leadSubSource: string | null;
  additionalSources: string[];
  testDriveDone: boolean;
  bookedAt: Date | string | null;
  retailedAt: Date | string | null;
};

type Officer = { id: string; name: string; isActive: boolean };

type Etbr = { e: number[]; t: number[]; b: number[]; r: number[] };
type Row = Etbr & { key: string; label: string };

const zero = (): Etbr => ({ e: [], t: [], b: [], r: [] });
const pct = (n: number, d: number) => (d ? `${Math.round((n / d) * 100)}%` : "—");
const COLUMNS = [
  { k: "e", label: "Enquiry" },
  { k: "t", label: "Test drive" },
  { k: "b", label: "Booking" },
  { k: "r", label: "Retail" },
] as const;

function buildRows(leads: Lead[], key: (l: Lead) => string[]) {
  const map = new Map<string, Etbr>();
  for (const l of leads) {
    for (const k of key(l)) {
      const c = map.get(k) ?? zero();
      c.e.push(l.id);
      if (l.testDriveDone) c.t.push(l.id);
      if (l.bookedAt || l.retailedAt) c.b.push(l.id);
      if (l.retailedAt) c.r.push(l.id);
      map.set(k, c);
    }
  }
  return [...map].map(([k, v]) => ({ key: k, label: k, ...v })).sort((a, b) => b.e.length - a.e.length || a.label.localeCompare(b.label));
}

function leadSourceLabelClient(source: string, sub: string | null) {
  return sub ? `${source} · ${sub}` : source;
}

export function ModelSourceEtbr({ leads, officers }: { leads: Lead[]; officers: Officer[] }) {
  const [so, setSo] = useState<string>("");
  const filtered = useMemo(() => (so ? leads.filter((l) => l.salesOfficerId === so) : leads), [leads, so]);

  const modelRows = useMemo(() => buildRows(filtered, (l) => [l.modelName ?? "Not known"]), [filtered]);
  const sourceRows = useMemo(
    () => buildRows(filtered, (l) => [leadSourceLabelClient(l.source, l.leadSubSource), ...l.additionalSources]),
    [filtered],
  );

  return (
    <div>
      <div className="mt-6 flex items-center gap-3">
        <label className="text-sm font-medium text-slate-700">Filter by Sales Officer:</label>
        <select value={so} onChange={(e) => setSo(e.target.value)} className="input w-auto">
          <option value="">All ({leads.length} leads)</option>
          {officers.map((o) => (
            <option key={o.id} value={o.id}>{o.name}{o.isActive ? "" : " (disabled)"}</option>
          ))}
        </select>
        {so && <span className="text-xs text-slate-500">{filtered.length} leads shown</span>}
      </div>
      <EtbrTable title="Model wise ETBR" firstColumn="Model" rows={modelRows} empty="No leads yet." />
      <EtbrTable title="Source wise ETBR" firstColumn="Source" rows={sourceRows} empty="No leads yet." />
    </div>
  );
}

function EtbrTable({ title, firstColumn, rows, empty }: { title: string; firstColumn: string; rows: Row[]; empty: string }) {
  const total: Etbr = rows.reduce((a, r) => ({ e: [...a.e, ...r.e], t: [...a.t, ...r.t], b: [...a.b, ...r.b], r: [...a.r, ...r.r] }), zero());
  return (
    <div className="card mt-6 overflow-x-auto">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-200 px-4 py-3">
        <h2 className="font-semibold">{title}</h2>
        <p className="text-xs text-slate-500">Click a number to see those leads</p>
      </div>
      <table className="w-full whitespace-nowrap text-sm">
        <thead className="bg-slate-50 text-left text-xs font-medium uppercase tracking-wide text-slate-500">
          <tr>
            <th className="px-4 py-3">{firstColumn}</th>
            {COLUMNS.map((c) => <th key={c.k} className="px-4 py-3 text-right">{c.label}</th>)}
            <th className="px-4 py-3 text-right" title="Retail ÷ Enquiry">Conversion</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((r) => (
            <tr key={r.key}>
              <td className="px-4 py-3 font-medium text-slate-900">{r.label}</td>
              {COLUMNS.map((c) => (
                <td key={c.k} className="px-4 py-2.5 text-right">
                  <LeadCount ids={r[c.k]} title={`${r.label} · ${c.label}`} />
                </td>
              ))}
              <td className="px-4 py-3 text-right text-slate-600">{pct(r.r.length, r.e.length)}</td>
            </tr>
          ))}
          {rows.length === 0 && (
            <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-500">{empty}</td></tr>
          )}
        </tbody>
        {rows.length > 0 && (
          <tfoot className="border-t border-slate-200 bg-slate-50 font-semibold">
            <tr>
              <td className="px-4 py-3">Total</td>
              {COLUMNS.map((c) => (
                <td key={c.k} className="px-4 py-2.5 text-right">
                  <LeadCount ids={total[c.k]} title={`${title} · Total ${c.label}`} />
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
