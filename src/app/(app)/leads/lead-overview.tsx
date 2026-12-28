type Slice = { label: string; value: number; color: string };

function PiePanel({ title, slices, total }: { title: string; slices: Slice[]; total: number }) {
  const visible = slices.filter(slice => slice.value > 0);
  const circumference = 2 * Math.PI * 56;
  let offset = 0;

  return (
    <section className="card p-5">
      <h2 className="font-medium text-slate-800">{title}</h2>
      {total === 0 ? <p className="py-10 text-center text-sm text-slate-500">No leads yet</p> : <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-3">
        <div className="relative size-36 shrink-0" role="img" aria-label={`${title}: ${visible.map(slice => `${slice.label} ${slice.value}`).join(", ")}`}>
          <svg viewBox="0 0 144 144" className="size-full -rotate-90">
            {visible.map(slice => {
              const length = (slice.value / total) * circumference;
              const currentOffset = offset;
              offset += length;
              return <circle key={slice.label} cx="72" cy="72" r="56" fill="none" stroke={slice.color} strokeWidth="24" strokeDasharray={`${length} ${circumference - length}`} strokeDashoffset={-currentOffset} />;
            })}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center"><span className="text-xl font-semibold tabular-nums text-slate-900">{total.toLocaleString()}</span><span className="text-xs text-slate-500">leads</span></div>
        </div>
        <ul className="min-w-36 flex-1 space-y-2">
          {slices.map(slice => <li key={slice.label} className="flex items-center justify-between gap-4 text-sm">
            <span className="flex items-center gap-2 text-slate-600"><span className="size-2.5 rounded-full" style={{ backgroundColor: slice.color }} />{slice.label}</span>
            <span className="tabular-nums text-slate-800">{slice.value.toLocaleString()}</span>
          </li>)}
        </ul>
      </div>}
    </section>
  );
}

function BarPanel({ title, items }: { title: string; items: { label: string; value: number }[] }) {
  const maximum = Math.max(1, ...items.map(item => item.value));
  return (
    <section className="card p-5">
      <h2 className="font-medium text-slate-800">{title}</h2>
      {items.length === 0 ? <p className="py-10 text-center text-sm text-slate-500">No leads yet</p> : <div className="mt-4 max-h-72 space-y-3 overflow-y-auto pr-1">
        {items.map(item => <div key={item.label} className="grid grid-cols-[minmax(6rem,0.8fr)_minmax(5rem,2fr)_3rem] items-center gap-3 text-sm">
          <span className="truncate text-slate-600" title={item.label}>{item.label}</span>
          <div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-brand-600" style={{ width: `${Math.max(2, (item.value / maximum) * 100)}%` }} /></div>
          <span className="text-right tabular-nums text-slate-800">{item.value.toLocaleString()}</span>
        </div>)}
      </div>}
    </section>
  );
}

export function LeadOverview({
  total, overdue, unassigned, qualified, pending, statuses, clusters, models,
}: {
  total: number;
  overdue: number;
  unassigned: number;
  qualified: number;
  pending: number;
  statuses: { label: string; value: number }[];
  clusters: { label: string; value: number }[];
  models: { label: string; value: number }[];
}) {
  const metrics = [
    { label: "Total leads", value: total, tone: "text-slate-900" },
    { label: "Overdue", value: overdue, tone: "text-red-700" },
    { label: "Unassigned", value: unassigned, tone: "text-amber-700" },
    { label: "Qualified", value: qualified, tone: "text-emerald-700" },
    { label: "Pending", value: pending, tone: "text-amber-700" },
  ];
  const statusColors: Record<string, string> = { Fresh: "#64748b", Qualified: "#059669", Pending: "#d97706", Lost: "#cbd5e1" };
  const assigned = Math.max(0, total - unassigned);

  return (
    <section aria-label="Lead overview" className="mt-6 space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {metrics.map(metric => <div key={metric.label} className="card px-4 py-3.5">
          <p className="text-sm text-slate-500">{metric.label}</p>
          <p className={`mt-1 text-2xl font-semibold tabular-nums ${metric.tone}`}>{metric.value.toLocaleString()}</p>
        </div>)}
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        <PiePanel title="Lead status" total={total} slices={statuses.map(status => ({ ...status, color: statusColors[status.label] ?? "#94a3b8" }))} />
        <PiePanel title="CAC assignment" total={total} slices={[{ label: "Assigned", value: assigned, color: "#2563eb" }, { label: "Unassigned", value: unassigned, color: "#d97706" }]} />
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        <BarPanel title="Leads by cluster" items={clusters} />
        <BarPanel title="Leads by vehicle model" items={models} />
      </div>
    </section>
  );
}
