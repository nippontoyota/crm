import Link from "next/link";
import { BadgeCheck, CalendarClock, Car, CircleDashed, List, XCircle, type LucideIcon } from "lucide-react";
import { prisma } from "@/lib/db";
import { leadScope } from "@/lib/leads";
import { ROLE_LABELS } from "@/lib/roles";
import { SO_STATUS_BADGE, SO_STATUS_LABELS, leadNo } from "@/lib/lead-options";
import { DrillProvider, LeadCount, PieChart, type DrillLead } from "./lead-drill";

/** E-T-B-R lead ids: Enquiries, Test drives done, Bookings (incl. those since retailed), Retails. */
type Etbr = { e: number[]; t: number[]; b: number[]; r: number[] };
type Row = Etbr & { key: string; label: string; sub?: string };
const zero = (): Etbr => ({ e: [], t: [], b: [], r: [] });
const merge = (a: Etbr, b: Etbr): Etbr => ({ e: [...a.e, ...b.e], t: [...a.t, ...b.t], b: [...a.b, ...b.b], r: [...a.r, ...b.r] });
/** Trade-in answers in a fixed order and colour (validated categorical slots 1-3; grey = not captured). */
const TRADE_IN = [
  { value: "Yes", label: "Yes", color: "#257de0" },
  { value: "Additional", label: "Additional", color: "#f47230" },
  { value: "First Time", label: "Buying for first time", color: "#00b894" },
] as const;
const NOT_CAPTURED = { label: "Not captured", color: "#94a3b8" };
const tradeInLabel = (v: string | null) => TRADE_IN.find((t) => t.value === v)?.label ?? NOT_CAPTURED.label;

const pct = (n: number, d: number) => (d ? `${Math.round((n / d) * 100)}%` : "—");

/** Team Leader / Sales Manager home: KPI cards, ETBR reports and lost-lead analysis for their team. */
export async function TeamDashboard({ user }: { user: { id: string; name: string; role: "TEAM_LEADER" | "SALES_MANAGER" } }) {
  const isManager = user.role === "SALES_MANAGER";
  const me = await prisma.user.findUnique({ where: { id: user.id }, select: { branchId: true, branch: { select: { name: true } } } });

  // Team Leader: their Sales Officers. Sales Manager: every Sales Officer of the branch.
  const [officers, teamLeaders, leads] = await Promise.all([
    prisma.user.findMany({
      where: isManager ? { role: "SALES_OFFICER", branchId: me?.branchId ?? "-" } : { role: "SALES_OFFICER", teamLeaderId: user.id },
      orderBy: [{ teamLeader: { name: "asc" } }, { name: "asc" }],
      select: { id: true, name: true, isActive: true, teamLeaderId: true, teamLeader: { select: { name: true } } },
    }),
    isManager
      ? prisma.user.findMany({
          where: { role: "TEAM_LEADER", branchId: me?.branchId ?? "-" },
          orderBy: { name: "asc" },
          select: { id: true, name: true, isActive: true },
        })
      : Promise.resolve([]),
    prisma.lead.findMany({
      where: { AND: [leadScope(user), { salesOfficerId: { not: null } }] },
      orderBy: { id: "desc" },
      select: {
        id: true, name: true, phone: true, salesOfficer: { select: { name: true } },
        salesOfficerId: true, soStatus: true, soReason: true, soDetail: true, source: true,
        testDriveDone: true, bookedAt: true, retailedAt: true, tradeIn: true, tradeInMake: true, tradeInModel: true, model: { select: { name: true } },
      },
    }),
  ]);

  /* ---------- KPI cards (current stage of each lead) ---------- */
  const stage = { untouched: 0, followUp: 0, lost: 0, booked: 0, retailed: 0 };
  for (const l of leads) {
    const s = l.soStatus ?? "FRESH";
    if (s === "FRESH") stage.untouched++;
    else if (s === "FOLLOW_UP") stage.followUp++;
    else if (s === "LOST") stage.lost++;
    else if (s === "BOOKED") stage.booked++;
    else stage.retailed++;
  }
  const cards: { label: string; value: number; icon: LucideIcon; href: string; tone?: string }[] = [
    { label: "Assigned to team", value: leads.length, icon: List, href: "/leads" },
    { label: "Untouched", value: stage.untouched, icon: CircleDashed, href: "/leads?status=FRESH", tone: stage.untouched ? "text-amber-600" : undefined },
    { label: "Under follow-up", value: stage.followUp, icon: CalendarClock, href: "/leads?status=FOLLOW_UP" },
    { label: "Lost", value: stage.lost, icon: XCircle, href: "/leads?status=LOST" },
    { label: "Booked", value: stage.booked, icon: BadgeCheck, href: "/leads?status=BOOKED" },
    { label: "Retailed", value: stage.retailed, icon: Car, href: "/leads?status=RETAILED" },
  ];

  const drill: Record<number, DrillLead> = Object.fromEntries(
    leads.map((l) => {
      const s = l.soStatus ?? "FRESH";
      return [l.id, {
        id: l.id, no: leadNo(l.id), name: l.name, phone: l.phone, stage: SO_STATUS_LABELS[s], stageBadge: SO_STATUS_BADGE[s],
        salesOfficer: l.salesOfficer?.name ?? "—", model: l.model?.name ?? null, testDrive: l.testDriveDone,
      }];
    }),
  );

  /* ---------- ETBR reports ---------- */
  const add = (map: Map<string, Etbr>, key: string, l: (typeof leads)[number]) => {
    const c = map.get(key) ?? zero();
    c.e.push(l.id);
    if (l.testDriveDone) c.t.push(l.id);
    if (l.bookedAt || l.retailedAt) c.b.push(l.id);
    if (l.retailedAt) c.r.push(l.id);
    map.set(key, c);
  };
  const bySo = new Map<string, Etbr>();
  const byModel = new Map<string, Etbr>();
  const bySource = new Map<string, Etbr>();
  for (const l of leads) {
    add(bySo, l.salesOfficerId!, l);
    add(byModel, l.model?.name ?? "Not known", l);
    add(bySource, l.source, l);
  }
  const soRows: Row[] = officers.map((o) => ({
    key: o.id,
    label: o.name + (o.isActive ? "" : " (disabled)"),
    sub: isManager ? o.teamLeader?.name ?? "No Team Leader" : undefined,
    ...(bySo.get(o.id) ?? zero()),
  }));
  // Sales Manager: the same counts added up per Team Leader (via each Sales Officer's Team Leader).
  const byTl = new Map<string, Etbr>();
  const teamSize = new Map<string, number>();
  for (const o of officers) {
    const key = o.teamLeaderId ?? "none";
    teamSize.set(key, (teamSize.get(key) ?? 0) + 1);
    const c = bySo.get(o.id);
    if (!c) continue;
    byTl.set(key, merge(byTl.get(key) ?? zero(), c));
  }
  const tlRows: Row[] = teamLeaders.map((t) => ({
    key: t.id,
    label: t.name + (t.isActive ? "" : " (disabled)"),
    sub: String(teamSize.get(t.id) ?? 0),
    ...(byTl.get(t.id) ?? zero()),
  }));
  if (teamSize.has("none"))
    tlRows.push({ key: "none", label: "No Team Leader", sub: String(teamSize.get("none")), ...(byTl.get("none") ?? zero()) });

  const sorted = (m: Map<string, Etbr>): Row[] =>
    [...m].map(([k, v]) => ({ key: k, label: k, ...v })).sort((a, b) => b.e.length - a.e.length || a.label.localeCompare(b.label));

  /* ---------- Trade-in analysis ---------- */
  const byTradeIn = new Map<string, Etbr>();
  const vehicles = new Map<string, number[]>();
  const soTrade = new Map<string, Map<string, number[]>>();
  for (const l of leads) {
    const label = tradeInLabel(l.tradeIn);
    add(byTradeIn, label, l);
    if (l.tradeIn === "Yes") {
      const car = [l.tradeInMake, l.tradeInModel].filter(Boolean).join(" ") || "Not given";
      vehicles.set(car, [...(vehicles.get(car) ?? []), l.id]);
    }
    const m = soTrade.get(l.salesOfficerId!) ?? new Map<string, number[]>();
    m.set(label, [...(m.get(label) ?? []), l.id]);
    soTrade.set(l.salesOfficerId!, m);
  }
  const tradeLabels = [...TRADE_IN.map((t) => t.label), NOT_CAPTURED.label];
  const tradeRows: Row[] = tradeLabels.filter((k) => byTradeIn.has(k)).map((k) => ({ key: k, label: k, ...byTradeIn.get(k)! }));
  const pieSlices = [...TRADE_IN, NOT_CAPTURED].map((t) => ({ label: t.label, color: t.color, ids: byTradeIn.get(t.label)?.e ?? [] }));
  const showNotCaptured = byTradeIn.has(NOT_CAPTURED.label);
  const soTradeCols = showNotCaptured ? tradeLabels : tradeLabels.slice(0, 3);

  /* ---------- Lost leads analysis ---------- */
  const lostLeads = leads.filter((l) => l.soStatus === "LOST");
  const lostBy = new Map<string, number[]>();
  const lostTo = new Map<string, number[]>();
  const push = (m: Map<string, number[]>, k: string, id: number) => m.set(k, [...(m.get(k) ?? []), id]);
  for (const l of lostLeads) {
    const reason = l.soReason ?? "Not given";
    push(lostBy, reason, l.id);
    if (l.soDetail) push(lostTo, `${reason}: ${l.soDetail}`, l.id);
  }
  const desc = (m: Map<string, number[]>) => [...m].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]));

  return (
    <DrillProvider leads={drill}>
      <h1 className="text-2xl font-semibold">Welcome, {user.name.split(" ")[0]}</h1>
      <p className="mt-1 text-sm text-slate-500">
        <span className="font-medium text-slate-700">{ROLE_LABELS[user.role]}</span>
        {me?.branch && <> · {me.branch.name}</>}
        {" · "}{officers.length} Sales {officers.length === 1 ? "Officer" : "Officers"}
      </p>

      <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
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

      {isManager && (
        <EtbrTable title="Team Leader wise ETBR" firstColumn="Team Leader" subColumn="Sales Officers" rows={tlRows} empty="No Team Leaders in this branch yet." />
      )}
      <EtbrTable
        title="Sales Officer wise ETBR"
        firstColumn="Sales Officer"
        subColumn={isManager ? "Team Leader" : undefined}
        rows={soRows}
        empty={`No Sales Officers ${isManager ? "in this branch" : "in your team"} yet.`}
      />
      <EtbrTable title="Model wise ETBR" firstColumn="Model" rows={sorted(byModel)} empty="No leads yet." />
      <EtbrTable title="Source wise ETBR" firstColumn="Source" rows={sorted(bySource)} empty="No leads yet." />

      <h2 className="mt-10 text-lg font-semibold">Trade-in analysis</h2>
      <div className="mt-3 grid gap-6 lg:grid-cols-3">
        <div className="card lg:col-span-2">
          <Heading title="Trade-in distribution" note={`Total enquiries: ${leads.length} · click a slice to see those leads`} />
          <div className="p-4">
            <PieChart title="Trade-in" slices={pieSlices} />
          </div>
        </div>
        <div className="card overflow-x-auto">
          <Heading title="Cars offered in exchange" note="Leads with trade-in: Yes" />
          <table className="w-full whitespace-nowrap text-sm">
            <thead className={THEAD}>
              <tr>
                <th className="px-4 py-3">Make & model</th>
                <th className="px-4 py-3 text-right">Leads</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {desc(vehicles).map(([car, ids]) => (
                <tr key={car}>
                  <td className="px-4 py-3">{car}</td>
                  <td className="px-4 py-2.5 text-right"><LeadCount ids={ids} title={`Exchange: ${car}`} /></td>
                </tr>
              ))}
              {vehicles.size === 0 && <EmptyRow cols={2} text="No exchange vehicles yet." />}
            </tbody>
          </table>
        </div>
      </div>
      <EtbrTable title="Trade-in wise ETBR" firstColumn="Trade-in" rows={tradeRows} empty="No leads yet." />

      <div className="card mt-6 overflow-x-auto">
        <Heading title="Sales Officer wise trade-in leads" note="Click a number to see those leads" />
        <table className="w-full whitespace-nowrap text-sm">
          <thead className={THEAD}>
            <tr>
              <th className="px-4 py-3">Sales Officer</th>
              {isManager && <th className="px-4 py-3">Team Leader</th>}
              {soTradeCols.map((c) => <th key={c} className="px-4 py-3 text-right">{c}</th>)}
              <th className="px-4 py-3 text-right">Total</th>
              <th className="px-4 py-3 text-right" title="Yes ÷ Total">Exchange %</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {officers.map((o) => {
              const m = soTrade.get(o.id);
              const all = soTradeCols.flatMap((c) => m?.get(c) ?? []);
              const yes = m?.get("Yes") ?? [];
              return (
                <tr key={o.id}>
                  <td className="px-4 py-3 font-medium text-slate-900">{o.name}</td>
                  {isManager && <td className="px-4 py-3 text-slate-600">{o.teamLeader?.name ?? "No Team Leader"}</td>}
                  {soTradeCols.map((c) => (
                    <td key={c} className="px-4 py-2.5 text-right"><LeadCount ids={m?.get(c) ?? []} title={`${o.name} · ${c}`} /></td>
                  ))}
                  <td className="px-4 py-2.5 text-right"><LeadCount ids={all} title={`${o.name} · all leads`} /></td>
                  <td className="px-4 py-3 text-right text-slate-600">{pct(yes.length, all.length)}</td>
                </tr>
              );
            })}
            {officers.length === 0 && <EmptyRow cols={soTradeCols.length + (isManager ? 4 : 3)} text="No Sales Officers yet." />}
          </tbody>
          {officers.length > 0 && (
            <tfoot className="border-t border-slate-200 bg-slate-50 font-semibold">
              <tr>
                <td className="px-4 py-3" colSpan={isManager ? 2 : 1}>Total</td>
                {soTradeCols.map((c) => (
                  <td key={c} className="px-4 py-2.5 text-right"><LeadCount ids={byTradeIn.get(c)?.e ?? []} title={`Total · ${c}`} /></td>
                ))}
                <td className="px-4 py-2.5 text-right"><LeadCount ids={leads.map((l) => l.id)} title="All team leads" /></td>
                <td className="px-4 py-3 text-right">{pct(byTradeIn.get("Yes")?.e.length ?? 0, leads.length)}</td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      <h2 className="mt-10 text-lg font-semibold">Lost leads</h2>
      <div className="mt-3 grid gap-6 lg:grid-cols-2">
        <div className="card overflow-x-auto">
          <Heading title="Lost leads analysis" note={`${lostLeads.length} lost of ${leads.length} leads (${pct(lostLeads.length, leads.length)})`} />
          <table className="w-full whitespace-nowrap text-sm">
            <thead className={THEAD}>
              <tr>
                <th className="px-4 py-3">Lost reason</th>
                <th className="px-4 py-3 text-right">Count</th>
                <th className="px-4 py-3 text-right">Share</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {desc(lostBy).map(([reason, ids]) => (
                <tr key={reason}>
                  <td className="px-4 py-3">{reason}</td>
                  <td className="px-4 py-3 text-right"><LeadCount ids={ids} title={`Lost: ${reason}`} /></td>
                  <td className="px-4 py-3 text-right text-slate-600">{pct(ids.length, lostLeads.length)}</td>
                </tr>
              ))}
              {lostLeads.length === 0 && <EmptyRow cols={3} text="No lost leads." />}
            </tbody>
          </table>
        </div>
        <div className="card overflow-x-auto">
          <Heading title="Lost to whom" note="Competitor brand & model, or co-dealer" />
          <table className="w-full whitespace-nowrap text-sm">
            <thead className={THEAD}>
              <tr>
                <th className="px-4 py-3">Lost to</th>
                <th className="px-4 py-3 text-right">Count</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {desc(lostTo).map(([to, ids]) => (
                <tr key={to}>
                  <td className="px-4 py-3">{to}</td>
                  <td className="px-4 py-3 text-right"><LeadCount ids={ids} title={`Lost to ${to}`} /></td>
                </tr>
              ))}
              {lostTo.size === 0 && <EmptyRow cols={2} text="No competitor or co-dealer losses." />}
            </tbody>
          </table>
        </div>
      </div>
    </DrillProvider>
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
  { k: "e", label: "Enquiry" },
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
