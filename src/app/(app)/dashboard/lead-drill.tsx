"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import { ChevronRight } from "lucide-react";
import { Chart, LineController, LineElement, LinearScale, PointElement, Tooltip } from "chart.js";
import { Drawer } from "@/components/ui";

Chart.register(LineController, LineElement, PointElement, LinearScale, Tooltip);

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

export type TrendBucket = {
  key: string;
  label: string;
  qualified: number;
  lost: number;
  pending: number;
  leads: { qualified: number[]; lost: number[]; pending: number[] };
};

const TREND_SERIES = [
  { key: "qualified", label: "Qualified", color: "#059669" },
  { key: "lost", label: "Lost", color: "#e11d48" },
  { key: "pending", label: "Pending", color: "#d97706" },
] as const;

/** Chart.js line chart of status changes; clicking a point opens the leads behind that bucket. */
export function StatusTrendChart({ daily, monthly, drill }: {
  daily: TrendBucket[]; monthly: TrendBucket[]; drill: Record<number, DrillLead>;
}) {
  const [granularity, setGranularity] = useState<"daily" | "monthly">("daily");
  const { open, drawer } = useDrill();
  const openRef = useRef(open);
  openRef.current = open;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const buckets = granularity === "daily" ? daily : monthly;
  const totals = Object.fromEntries(TREND_SERIES.map((s) => [s.key, buckets.reduce((n, b) => n + b[s.key], 0)]));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const maxValue = Math.max(0, ...buckets.flatMap((b) => [b.qualified, b.lost, b.pending]));
    const step = Math.max(1, Math.ceil(maxValue / 4));
    // Fan out coincident points in x so each series stays individually clickable.
    const tied = (b: TrendBucket, key: (typeof TREND_SERIES)[number]["key"]) =>
      TREND_SERIES.filter((s) => b[s.key] === b[key]).length > 1;

    const chart = new Chart(canvas, {
      type: "line",
      data: {
        datasets: TREND_SERIES.map((s) => ({
          label: s.label,
          data: buckets.map((b, i) => ({
            x: tied(b, s.key) ? i + (TREND_SERIES.findIndex((x) => x.key === s.key) - 1) * 0.22 : i,
            y: b[s.key],
          })),
          borderColor: s.color,
          backgroundColor: s.color,
          borderWidth: 2,
          tension: 0.15,
          pointRadius: 3.5,
          pointHoverRadius: 5,
          pointHitRadius: 8,
          pointBorderColor: "#fff",
          pointBorderWidth: 1.5,
        })),
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        parsing: false,
        layout: { padding: { left: 8, right: 8 } },
        interaction: { mode: "nearest", intersect: false },
        hover: { mode: "nearest", intersect: false },
        onClick: (event, _elements, chart) => {
          if (!event.native) return;
          const hits = chart.getElementsAtEventForMode(event.native, "nearest", { intersect: true }, true);
          const hit = hits[0];
          if (!hit) return;
          const b = buckets[hit.index];
          const s = TREND_SERIES[hit.datasetIndex];
          if (b && s) openRef.current(b.leads[s.key], `${s.label} · ${b.key}`);
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              title: (items) => buckets[items[0].dataIndex]?.key ?? "",
              label: (item) => ` ${item.dataset.label}: ${item.parsed.y}`,
              footer: (items) => {
                const b = buckets[items[0].dataIndex];
                return b ? `Qualified ${b.qualified} · Lost ${b.lost} · Pending ${b.pending}` : "";
              },
            },
          },
        },
        scales: {
          x: {
            type: "linear",
            min: 0,
            max: Math.max(0, buckets.length - 1),
            grid: { display: false },
            border: { color: "#e2e8f0" },
            ticks: {
              stepSize: buckets.length <= 12 ? 1 : 2,
              precision: 0,
              color: "#94a3b8",
              font: { size: 10 },
              callback: (value) => buckets[Number(value)]?.label ?? "",
            },
          },
          y: {
            beginAtZero: true,
            suggestedMax: step * 4,
            grid: { color: "#e2e8f0" },
            border: { display: false },
            ticks: { stepSize: step, precision: 0, color: "#94a3b8", font: { size: 10 } },
          },
        },
      },
    });
    return () => chart.destroy();
  }, [buckets]);

  return (
    <DrillProvider leads={drill}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
        <div>
          <h2 className="font-semibold">Lead status trend</h2>
          <p className="text-xs text-slate-500">Qualified, Lost and Pending status changes · click a point to see those leads</p>
        </div>
        <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs font-medium" role="group" aria-label="Trend granularity">
          {(["daily", "monthly"] as const).map((g) => (
            <button
              key={g}
              type="button"
              aria-pressed={granularity === g}
              onClick={() => setGranularity(g)}
              className={`cursor-pointer rounded-md px-3 py-1.5 transition-colors ${
                granularity === g ? "bg-white text-brand-700 shadow-xs" : "text-slate-500 hover:text-slate-800"
              }`}
            >
              {g === "daily" ? "Daily (MTD)" : "Monthly (12 mo)"}
            </button>
          ))}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-4 px-4 pt-3 text-xs text-slate-600">
        {TREND_SERIES.map((s) => (
          <span key={s.key} className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: s.color }} />
            {s.label} <span className="font-semibold text-slate-800">{totals[s.key]}</span>
          </span>
        ))}
      </div>
      <div className="h-[260px] p-2">
        <canvas ref={canvasRef} role="img" aria-label="Lead status trend line chart" />
      </div>
      {drawer}
    </DrillProvider>
  );
}
