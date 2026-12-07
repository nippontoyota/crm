"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { createContext, useContext, useState } from "react";
import { ChevronRight } from "lucide-react";
import { Drawer } from "@/components/ui";

export type DrillLead = {
  id: number; no: string; name: string; phone: string; stage: string; stageBadge: string;
  salesOfficer: string; model: string | null; testDrive: boolean;
};

const LeadsContext = createContext<Record<number, DrillLead>>({});

/** Holds the details of every lead behind the report numbers, sent once for the whole page. */
export function DrillProvider({ leads, children }: { leads: Record<number, DrillLead>; children: React.ReactNode }) {
  return <LeadsContext.Provider value={leads}>{children}</LeadsContext.Provider>;
}

/** Side panel listing leads; clicking one opens its page (details, remarks, history). */
export function LeadsDrawer({ ids, title, onClose }: { ids: number[]; title: string; onClose: () => void }) {
  const leads = useContext(LeadsContext);
  return (
    <Drawer title={title} subtitle={`${ids.length} leads · pick one to see its details and history`} onClose={onClose} wide>
      <ul className="flex-1 divide-y divide-slate-100 overflow-y-auto">
        {ids.map((id) => {
          const l = leads[id];
          if (!l) return null;
          return (
            <li key={id}>
              <Link href={`/leads/${id}`} className="flex items-center gap-4 px-6 py-3 hover:bg-slate-50">
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-slate-900">
                    {l.name} <span className="ml-1 text-xs font-normal text-slate-400">{l.no}</span>
                  </p>
                  <p className="truncate text-sm text-slate-500">
                    {l.phone} · {l.salesOfficer}{l.model ? ` · ${l.model}` : ""}
                  </p>
                </div>
                {l.testDrive && <span className="text-xs text-emerald-700">✓ TD</span>}
                <span className={`rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${l.stageBadge}`}>{l.stage}</span>
                <ChevronRight size={16} className="shrink-0 text-slate-400" />
              </Link>
            </li>
          );
        })}
      </ul>
    </Drawer>
  );
}

/** Opens the leads behind a number: one lead goes straight to its page, several open the list. */
function useDrill() {
  const router = useRouter();
  const [shown, setShown] = useState<{ ids: number[]; title: string } | null>(null);
  const open = (ids: number[], title: string) => (ids.length === 1 ? router.push(`/leads/${ids[0]}`) : setShown({ ids, title }));
  const drawer = shown && <LeadsDrawer ids={shown.ids} title={shown.title} onClose={() => setShown(null)} />;
  return { open, drawer };
}

/** A report number that opens the leads behind it. */
export function LeadCount({ ids, title, className = "" }: { ids: number[]; title: string; className?: string }) {
  const { open, drawer } = useDrill();
  if (ids.length === 0) return <span className={`text-slate-400 ${className}`}>0</span>;
  return (
    <>
      <button
        type="button"
        onClick={() => open(ids, title)}
        className={`cursor-pointer rounded px-1.5 py-0.5 font-medium text-brand-700 underline decoration-brand-200 underline-offset-4 hover:bg-brand-50 hover:decoration-brand-600 ${className}`}
        title={ids.length === 1 ? "Open this lead" : `Show these ${ids.length} leads`}
      >
        {ids.length}
      </button>
      {drawer}
    </>
  );
}

export type PieSlice = { label: string; ids: number[]; color: string };

/** Pie chart with outside labels; clicking a slice or its label opens those leads. */
export function PieChart({ title, slices }: { title: string; slices: PieSlice[] }) {
  const { open, drawer } = useDrill();
  const [hover, setHover] = useState<string | null>(null);
  const parts = slices.filter((s) => s.ids.length > 0);
  const total = parts.reduce((n, s) => n + s.ids.length, 0);
  if (!total) return <p className="py-16 text-center text-sm text-slate-500">No data yet.</p>;

  const W = 720, H = 290, cx = W / 2, cy = H / 2, r = 105;
  const pt = (angle: number, radius: number) => [cx + radius * Math.sin(angle), cy - radius * Math.cos(angle)] as const;
  let start = 0;
  const arcs = parts.map((s) => {
    const sweep = (s.ids.length / total) * Math.PI * 2;
    const a0 = start, a1 = start + sweep, mid = start + sweep / 2;
    start = a1;
    const [x0, y0] = pt(a0, r), [x1, y1] = pt(a1, r);
    const d = parts.length === 1
      ? `M ${cx} ${cy - r} A ${r} ${r} 0 1 1 ${cx - 0.01} ${cy - r} Z`
      : `M ${cx} ${cy} L ${x0} ${y0} A ${r} ${r} 0 ${sweep > Math.PI ? 1 : 0} 1 ${x1} ${y1} Z`;
    const [lx0, ly0] = pt(mid, r + 4), [lx1, ly1] = pt(mid, r + 18);
    const right = Math.sin(mid) >= 0;
    const pctText = `${Math.round((s.ids.length / total) * 1000) / 10}%`;
    return { s, d, lx0, ly0, lx1, ly1, right, text: `${s.label}: ${s.ids.length} (${pctText})` };
  });
  // Keep labels on each side at least 16px apart so small neighbouring slices don't overlap.
  for (const side of [true, false]) {
    const group = arcs.filter((a) => a.right === side).sort((a, b) => a.ly1 - b.ly1);
    for (let i = 1; i < group.length; i++) group[i].ly1 = Math.max(group[i].ly1, group[i - 1].ly1 + 16);
    const overflow = (group.at(-1)?.ly1 ?? 0) - (H - 8);
    if (overflow > 0) group.forEach((g) => (g.ly1 -= overflow));
  }

  return (
    <>
      <svg viewBox={`0 0 ${W} ${H}`} className="mx-auto w-full max-w-2xl overflow-visible" role="img" aria-label={title}>
        {arcs.map(({ s, d, text }) => (
          <path
            key={s.label}
            d={d}
            fill={s.color}
            stroke="#fff"
            strokeWidth={2}
            className="cursor-pointer transition-opacity"
            opacity={hover && hover !== s.label ? 0.45 : 1}
            onMouseEnter={() => setHover(s.label)}
            onMouseLeave={() => setHover(null)}
            onClick={() => open(s.ids, `${title}: ${s.label}`)}
          >
            <title>{`${text} · click to see the leads`}</title>
          </path>
        ))}
        {arcs.map(({ s, lx0, ly0, lx1, ly1, right, text }) => {
          const tx = lx1 + (right ? 10 : -10);
          return (
            <g
              key={s.label}
              className="cursor-pointer"
              onClick={() => open(s.ids, `${title}: ${s.label}`)}
              onMouseEnter={() => setHover(s.label)}
              onMouseLeave={() => setHover(null)}
            >
              <polyline points={`${lx0},${ly0} ${lx1},${ly1} ${tx - (right ? 4 : -4)},${ly1}`} fill="none" stroke="#94a3b8" strokeWidth={1} />
              <text x={tx} y={ly1} dy="0.35em" textAnchor={right ? "start" : "end"} className="fill-slate-700 text-[12px]">
                {text}
              </text>
            </g>
          );
        })}
      </svg>
      {drawer}
    </>
  );
}
