"use client";

import { useMemo, useState } from "react";
import { LeadCount } from "./lead-drill";

type Officer = {
  id: string;
  name: string;
  teamLeaderId: string | null;
  teamLeaderName: string | null;
  tradeInYesIds: number[];
  untouchedIds: number[];
  f1Ids: number[];
  f2Ids: number[];
  f3Ids: number[];
  f4Ids: number[];
  f5Ids: number[];
};

const BUCKETS = [
  { k: "untouchedIds" as const, label: "Untouched" },
  { k: "f1Ids" as const, label: "F1" },
  { k: "f2Ids" as const, label: "F2" },
  { k: "f3Ids" as const, label: "F3" },
  { k: "f4Ids" as const, label: "F4" },
  { k: "f5Ids" as const, label: "F5+" },
];

export function SoTradeFollowupTables({
  officers,
  teamLeaders,
  showTlFilter,
  totalTradeInYesIds,
}: {
  officers: Officer[];
  teamLeaders: { id: string; name: string; isActive: boolean }[];
  showTlFilter: boolean;
  totalTradeInYesIds: number[];
}) {
  const [tl, setTl] = useState<string>(() => (showTlFilter && teamLeaders[0] ? teamLeaders[0].id : ""));
  const filtered = useMemo(() => {
    if (!showTlFilter || !tl) return officers;
    return officers.filter((o) => (o.teamLeaderId ?? "none") === tl);
  }, [officers, tl, showTlFilter]);

  const tradeInTotalIds = useMemo(() => {
    if (!showTlFilter || !tl) return totalTradeInYesIds;
    return filtered.flatMap((o) => o.tradeInYesIds);
  }, [filtered, tl, showTlFilter, totalTradeInYesIds]);

  const bucketTotals = useMemo(() => {
    const t: Record<(typeof BUCKETS)[number]["k"], number[]> = {
      untouchedIds: [], f1Ids: [], f2Ids: [], f3Ids: [], f4Ids: [], f5Ids: [],
    };
    for (const o of filtered) for (const b of BUCKETS) t[b.k].push(...o[b.k]);
    return t;
  }, [filtered]);

  return (
    <>
      {showTlFilter && (
        <div className="mt-6 flex items-center gap-3">
          <label className="text-sm font-medium text-slate-700">Filter by Team Leader:</label>
          <select value={tl} onChange={(e) => setTl(e.target.value)} className="input w-auto">
            <option value="">All ({officers.length} Sales Officers)</option>
            {teamLeaders.map((t) => (
              <option key={t.id} value={t.id}>{t.name}{t.isActive ? "" : " (disabled)"}</option>
            ))}
            <option value="none">No Team Leader</option>
          </select>
          {tl && <span className="text-xs text-slate-500">{filtered.length} shown</span>}
        </div>
      )}

      {/* Trade-in table */}
      <div className="card mt-4 overflow-x-auto">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-200 px-4 py-3">
          <h2 className="font-semibold">Sales Officer wise trade-in</h2>
          <p className="text-xs text-slate-500">Leads with trade-in: Yes</p>
        </div>
        <table className="w-full whitespace-nowrap text-sm">
          <thead className="bg-slate-50 text-left text-xs font-medium uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-3">Sales Officer</th>
              {showTlFilter && <th className="px-4 py-3">Team Leader</th>}
              <th className="px-4 py-3 text-right">Yes</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.map((o) => (
              <tr key={o.id}>
                <td className="px-4 py-3 font-medium text-slate-900">{o.name}</td>
                {showTlFilter && <td className="px-4 py-3 text-slate-600">{o.teamLeaderName ?? "No Team Leader"}</td>}
                <td className="px-4 py-2.5 text-right"><LeadCount ids={o.tradeInYesIds} title={`${o.name} · Trade-in: Yes`} /></td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr><td colSpan={showTlFilter ? 3 : 2} className="px-4 py-8 text-center text-slate-500">No Sales Officers.</td></tr>
            )}
          </tbody>
          {filtered.length > 0 && (
            <tfoot className="border-t border-slate-200 bg-slate-50 font-semibold">
              <tr>
                <td className="px-4 py-3" colSpan={showTlFilter ? 2 : 1}>Total</td>
                <td className="px-4 py-2.5 text-right"><LeadCount ids={tradeInTotalIds} title="Trade-in: Yes" /></td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      {/* Follow-up analysis */}
      <div className="card mt-6 overflow-x-auto">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-200 px-4 py-3">
          <h2 className="font-semibold">Sales Officer wise Follow-up Analysis</h2>
          <p className="text-xs text-slate-500">F<i>N</i> = leads with exactly <i>N</i> follow-ups done (F5+ = 5 or more). Click a number to see those leads.</p>
        </div>
        <table className="w-full whitespace-nowrap text-sm">
          <thead className="bg-slate-50 text-left text-xs font-medium uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-3">Sales Officer</th>
              {showTlFilter && <th className="px-4 py-3">Team Leader</th>}
              {BUCKETS.map((b) => <th key={b.k} className="px-4 py-3 text-right">{b.label}</th>)}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.map((o) => (
              <tr key={o.id}>
                <td className="px-4 py-3 font-medium text-slate-900">{o.name}</td>
                {showTlFilter && <td className="px-4 py-3 text-slate-600">{o.teamLeaderName ?? "No Team Leader"}</td>}
                {BUCKETS.map((b) => (
                  <td key={b.k} className="px-4 py-2.5 text-right">
                    <LeadCount ids={o[b.k]} title={`${o.name} · ${b.label}`} />
                  </td>
                ))}
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr><td colSpan={(showTlFilter ? 1 : 0) + 1 + BUCKETS.length} className="px-4 py-8 text-center text-slate-500">No Sales Officers.</td></tr>
            )}
          </tbody>
          {filtered.length > 0 && (
            <tfoot className="border-t border-slate-200 bg-slate-50 font-semibold">
              <tr>
                <td className="px-4 py-3" colSpan={showTlFilter ? 2 : 1}>Total</td>
                {BUCKETS.map((b) => (
                  <td key={b.k} className="px-4 py-2.5 text-right">
                    <LeadCount ids={bucketTotals[b.k]} title={`Total · ${b.label}`} />
                  </td>
                ))}
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </>
  );
}
