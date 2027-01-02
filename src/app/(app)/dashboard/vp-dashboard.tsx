import Link from "next/link";
import { BadgeCheck, CalendarClock, Car, CircleDashed, List, XCircle, type LucideIcon } from "lucide-react";
import { prisma } from "@/lib/db";
import { ROLE_LABELS } from "@/lib/roles";
import { SO_STATUS_BADGE, SO_STATUS_LABELS, leadNo } from "@/lib/lead-options";
import { DrillProvider, LeadCount, type DrillLead } from "./lead-drill";

type Etbr = { l: number[]; e: number[]; u: number[]; t: number[]; b: number[]; r: number[] };
type Row = Etbr & { key: string; label: string; sub?: string };
const zero = (): Etbr => ({ l: [], e: [], u: [], t: [], b: [], r: [] });
const merge = (a: Etbr, b: Etbr): Etbr => ({ l: [...a.l, ...b.l], e: [...a.e, ...b.e], u: [...a.u, ...b.u], t: [...a.t, ...b.t], b: [...a.b, ...b.b], r: [...a.r, ...b.r] });
const pct = (n: number, d: number) => (d ? `${Math.round((n / d) * 100)}%` : "—");

/** VP Sales home: same shape as the Sales Manager view, but rolled up branch-wise and cluster-wise across every branch. */
export async function VpDashboard({ user, clusterId, clusterName }: {
  user: { id: string; name: string; role: "VP_SALES" | "CLUSTER_HEAD" };
  /** When set, everything is scoped to this cluster only (used by Cluster Heads). */
  clusterId?: string;
  clusterName?: string;
}) {
  const branchFilter = clusterId ? { clusterId } : {};
  const leadBranchFilter = clusterId ? { branch: { clusterId } } : {};
  const [branches, leads, pendingAssign] = await Promise.all([
    prisma.branch.findMany({
      where: branchFilter,
      orderBy: { name: "asc" },
      select: {
        id: true, name: true,
        cluster: { select: { id: true, name: true } },
      },
    }),
    prisma.lead.findMany({
      // Every lead in scope (full system for VP, cluster branches for Cluster Head).
      // For Cluster Heads we require a branch match since no-branch leads can't be attributed to a cluster.
      where: clusterId ? leadBranchFilter : undefined,
      orderBy: { id: "desc" },
      select: {
        id: true, name: true, phone: true, branchId: true,
        source: true, leadSubSource: true, status: true,
        salesOfficer: { select: { name: true } },
        salesOfficerId: true, soStatus: true, soReason: true, soDetail: true,
        testDriveDone: true, bookedAt: true, retailedAt: true, model: { select: { name: true } },
      },
    }),
    // Leads CAC has qualified to a Team Leader, still awaiting a Sales Officer pick.
    prisma.lead.findMany({
      where: {
        teamLeaderId: { not: null }, salesOfficerId: null, branchId: { not: null },
        ...(clusterId ? leadBranchFilter : {}),
      },
      select: {
        id: true, branchId: true,
        teamLeader: { select: { id: true, name: true } },
      },
    }),
  ]);

  /* ---------- KPI cards ---------- */
  const qualified = leads.filter((l) => l.status === "QUALIFIED");
  const assigned = leads.filter((l) => l.salesOfficerId);
  const stage = { untouched: 0, followUp: 0, lost: 0, booked: 0, retailed: 0 };
  for (const l of assigned) {
    const s = l.soStatus ?? "FRESH";
    if (s === "FRESH") stage.untouched++;
    else if (s === "FOLLOW_UP") stage.followUp++;
    else if (s === "LOST" || s === "BOOKING_CANCELLED") stage.lost++;
    else if (s === "BOOKED") stage.booked++;
    else stage.retailed++;
  }
  const cards: { label: string; value: number; icon: LucideIcon; href: string; tone?: string }[] = [
    { label: "All leads (L)", value: leads.length, icon: List, href: "/leads" },
    { label: "Enquiries (E · qualified)", value: qualified.length, icon: List, href: "/leads?status=QUALIFIED" },
    { label: "Untouched", value: stage.untouched, icon: CircleDashed, href: "/leads?status=FRESH", tone: stage.untouched ? "text-amber-600" : undefined },
    { label: "Under follow-up", value: stage.followUp, icon: CalendarClock, href: "/leads?status=FOLLOW_UP" },
    { label: "Lost", value: stage.lost, icon: XCircle, href: "/leads?status=LOST" },
    { label: "Booked", value: stage.booked, icon: BadgeCheck, href: "/leads?status=BOOKED" },
    { label: "Retailed", value: stage.retailed, icon: Car, href: "/leads?status=RETAILED" },
  ];

  /* ---------- Drill map ---------- */
  const drill: Record<number, DrillLead> = Object.fromEntries(
    leads.map((l) => {
      const s = l.soStatus ?? "FRESH";
      const unassigned = !l.salesOfficerId;
      return [l.id, {
        id: l.id, no: leadNo(l.id), name: l.name, phone: l.phone,
        stage: unassigned ? "Unassigned" : SO_STATUS_LABELS[s],
        stageBadge: unassigned ? "bg-slate-100 text-slate-700 ring-slate-200" : SO_STATUS_BADGE[s],
        salesOfficer: l.salesOfficer?.name ?? "—", model: l.model?.name ?? null, testDrive: l.testDriveDone,
      }];
    }),
  );

  /* ---------- LETBR aggregation ---------- */
  // L: every lead. E: qualified (by CAC). U/T/B/R: only meaningful once the SO has it.
  const add = (map: Map<string, Etbr>, key: string, l: (typeof leads)[number]) => {
    const c = map.get(key) ?? zero();
    c.l.push(l.id);
    if (l.status === "QUALIFIED") c.e.push(l.id);
    if (l.salesOfficerId) {
      if ((l.soStatus ?? "FRESH") === "FRESH") c.u.push(l.id);
      if (l.testDriveDone) c.t.push(l.id);
      if (l.bookedAt || l.retailedAt) c.b.push(l.id);
      if (l.retailedAt) c.r.push(l.id);
    }
    map.set(key, c);
  };
  const byBranch = new Map<string, Etbr>();
  for (const l of leads) if (l.branchId) add(byBranch, l.branchId, l);
  const branchRows: Row[] = branches.map((b) => ({
    key: b.id,
    label: b.name,
    sub: b.cluster?.name ?? "No cluster",
    ...(byBranch.get(b.id) ?? zero()),
  }));

  /* ---------- Cluster-wise ETBR ---------- */
  const branchToCluster = new Map(branches.map((b) => [b.id, b.cluster?.id ?? "none"]));
  const clusterNames = new Map<string, string>();
  for (const b of branches) clusterNames.set(b.cluster?.id ?? "none", b.cluster?.name ?? "No cluster");
  const clusterSize = new Map<string, number>();
  for (const b of branches) {
    const k = b.cluster?.id ?? "none";
    clusterSize.set(k, (clusterSize.get(k) ?? 0) + 1);
  }
  const byCluster = new Map<string, Etbr>();
  for (const l of leads) {
    if (!l.branchId) continue;
    const cid = branchToCluster.get(l.branchId) ?? "none";
    add(byCluster, cid, l);
  }
  const clusterRows: Row[] = [...clusterNames.entries()].map(([cid, name]) => ({
    key: cid,
    label: name,
    sub: `${clusterSize.get(cid) ?? 0} ${clusterSize.get(cid) === 1 ? "branch" : "branches"}`,
    ...(byCluster.get(cid) ?? zero()),
  })).sort((a, b) => a.label.localeCompare(b.label));

  /* ---------- Source-wise ETBR ---------- */
  const bySource = new Map<string, Etbr>();
  const subsByParent = new Map<string, Set<string>>();
  for (const l of leads) {
    const src = l.source || "Unknown";
    add(bySource, src, l);
    if (l.leadSubSource) {
      const key = `${src} · ${l.leadSubSource}`;
      add(bySource, key, l);
      const set = subsByParent.get(src) ?? new Set<string>();
      set.add(l.leadSubSource);
      subsByParent.set(src, set);
    }
  }
  const sourceRows: Row[] = [];
  const sortedSources = [...new Set([...bySource.keys()].filter(k => !k.includes(" · ")))]
    .sort((a, b) => (bySource.get(b)!.l.length - bySource.get(a)!.l.length) || a.localeCompare(b));
  for (const src of sortedSources) {
    const subs = [...(subsByParent.get(src) ?? [])].sort();
    sourceRows.push({
      key: src,
      label: src,
      sub: subs.length ? `${subs.length} sub-${subs.length === 1 ? "source" : "sources"}` : undefined,
      ...bySource.get(src)!,
    });
    for (const sub of subs) {
      const key = `${src} · ${sub}`;
      sourceRows.push({
        key,
        label: `    · ${sub}`,
        ...bySource.get(key)!,
      });
    }
  }

  /* ---------- Model-wise ETBR ---------- */
  const byModel = new Map<string, Etbr>();
  for (const l of leads) add(byModel, l.model?.name ?? "Not specified", l);
  const modelRows: Row[] = [...byModel.entries()]
    .sort((a, b) => b[1].l.length - a[1].l.length || a[0].localeCompare(b[0]))
    .map(([name, e]) => ({ key: name, label: name, ...e }));

  return (
    <DrillProvider leads={drill}>
      <h1 className="text-2xl font-semibold">Welcome, {user.name.split(" ")[0]}</h1>
      <p className="mt-1 text-sm text-slate-500">
        <span className="font-medium text-slate-700">{ROLE_LABELS[user.role]}</span>
        {clusterName && <> · {clusterName}</>}
        {" · "}{branches.length} {branches.length === 1 ? "branch" : "branches"}
        {!clusterId && <>{" · "}{clusterNames.size} {clusterNames.size === 1 ? "cluster" : "clusters"}</>}
      </p>

      <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-7">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <Link key={c.label} href={c.href} className="card flex items-start justify-between p-4 transition-shadow hover:shadow-md">
              <div>
                <p className="text-sm text-slate-500">{c.label}</p>
                <p className={`mt-2 text-3xl font-semibold ${c.tone ?? ""}`}>{c.value}</p>
              </div>
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-600"><Icon size={18} /></span>
            </Link>
          );
        })}
      </div>

      <EtbrTable title="Cluster wise ETBR" firstColumn="Cluster" subColumn="Branches" rows={clusterRows} empty="No clusters yet." />
      <EtbrTable title="Branch wise ETBR" firstColumn="Branch" subColumn="Cluster" rows={branchRows} empty="No branches yet." />
      <EtbrTable title="Source wise ETBR" firstColumn="Source" subColumn="Sub-sources" rows={sourceRows} empty="No leads yet." />
      <EtbrTable title="Model wise ETBR" firstColumn="Model" rows={modelRows} empty="No leads yet." />
      <PendingAssignTable branches={branches} pending={pendingAssign} />
    </DrillProvider>
  );
}

function PendingAssignTable({ branches, pending }: {
  branches: { id: string; name: string; cluster: { id: string; name: string } | null }[];
  pending: { id: number; branchId: string | null; teamLeader: { id: string; name: string } | null }[];
}) {
  const byBranch = new Map<string, { total: number; byTl: Map<string, number> }>();
  for (const p of pending) {
    if (!p.branchId) continue;
    const row = byBranch.get(p.branchId) ?? { total: 0, byTl: new Map() };
    row.total++;
    const tlName = p.teamLeader?.name ?? "No Team Leader";
    row.byTl.set(tlName, (row.byTl.get(tlName) ?? 0) + 1);
    byBranch.set(p.branchId, row);
  }
  const rows = branches
    .map((b) => ({ branch: b, data: byBranch.get(b.id) }))
    .filter((r) => r.data && r.data.total > 0);
  const total = pending.length;
  return (
    <div className="card mt-6 overflow-x-auto">
      <Heading title="Pending to assign (TL → SO)" note={`${total} ${total === 1 ? "lead" : "leads"} handed to a Team Leader, still awaiting a Sales Officer`} />
      <table className="w-full whitespace-nowrap text-sm">
        <thead className={THEAD}>
          <tr>
            <th className="px-4 py-3">Branch</th>
            <th className="px-4 py-3">Cluster</th>
            <th className="px-4 py-3">Team Leaders</th>
            <th className="px-4 py-3 text-right">Pending</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map(({ branch, data }) => {
            const tls = [...data!.byTl.entries()]
              .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
              .map(([name, n]) => `${name} (${n})`).join(", ");
            return (
              <tr key={branch.id}>
                <td className="px-4 py-3 font-medium text-slate-900">{branch.name}</td>
                <td className="px-4 py-3 text-slate-600">{branch.cluster?.name ?? "No cluster"}</td>
                <td className="px-4 py-3 text-slate-600">{tls}</td>
                <td className="px-4 py-3 text-right text-amber-700 font-semibold">{data!.total}</td>
              </tr>
            );
          })}
          {rows.length === 0 && <EmptyRow cols={4} text="Nothing pending — every Team Leader has assigned their leads." />}
        </tbody>
        {rows.length > 0 && (
          <tfoot className="border-t border-slate-200 bg-slate-50 font-semibold">
            <tr>
              <td className="px-4 py-3" colSpan={3}>Total</td>
              <td className="px-4 py-3 text-right">{total}</td>
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}

const THEAD = "bg-slate-50 text-left text-xs font-medium uppercase tracking-wide text-slate-500";

function Heading({ title, note }: { title: string; note?: string }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-200 px-4 py-3">
      <h2 className="font-semibold">{title}</h2>
      {note && <p className="text-xs text-slate-500">{note}</p>}
    </div>
  );
}

function EmptyRow({ cols, text }: { cols: number; text: string }) {
  return (
    <tr>
      <td colSpan={cols} className="px-4 py-8 text-center text-slate-500">{text}</td>
    </tr>
  );
}

const COLUMNS = [
  { k: "l", label: "Lead" },
  { k: "e", label: "Enquiry" },
  { k: "u", label: "Untouched" },
  { k: "t", label: "Test drive" },
  { k: "b", label: "Booking" },
  { k: "r", label: "Retail" },
] as const;

function EtbrTable({ title, firstColumn, subColumn, rows, empty }: {
  title: string; firstColumn: string; subColumn?: string; rows: Row[]; empty: string;
}) {
  const total = rows.reduce(merge, zero());
  const cols = subColumn ? 7 : 6;
  return (
    <div className="card mt-6 overflow-x-auto">
      <Heading title={title} note="Click a number to see those leads" />
      <table className="w-full whitespace-nowrap text-sm">
        <thead className={THEAD}>
          <tr>
            <th className="px-4 py-3">{firstColumn}</th>
            {subColumn && <th className="px-4 py-3">{subColumn}</th>}
            {COLUMNS.map((c) => <th key={c.k} className="px-4 py-3 text-right">{c.label}</th>)}
            <th className="px-4 py-3 text-right" title="Retail ÷ Enquiry">Conversion</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((r) => (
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
          {rows.length === 0 && <EmptyRow cols={cols} text={empty} />}
        </tbody>
        {rows.length > 0 && (
          <tfoot className="border-t border-slate-200 bg-slate-50 font-semibold">
            <tr>
              <td className="px-4 py-3" colSpan={subColumn ? 2 : 1}>Total</td>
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
