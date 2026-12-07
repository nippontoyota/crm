import Link from "next/link";
import type { SoStatus } from "@prisma/client";
import { BadgeCheck, CalendarClock, Car, List, XCircle, type LucideIcon } from "lucide-react";
import { prisma } from "@/lib/db";
import { leadScope } from "@/lib/leads";
import { ROLE_LABELS } from "@/lib/roles";

type Counts = Record<SoStatus, number> & { total: number };
const empty = (): Counts => ({ total: 0, FRESH: 0, FOLLOW_UP: 0, LOST: 0, BOOKED: 0, RETAILED: 0 });

/** Team Leader / Sales Manager home: team totals and a row per Sales Officer. */
export async function TeamDashboard({ user }: { user: { id: string; name: string; role: "TEAM_LEADER" | "SALES_MANAGER" } }) {
  const isManager = user.role === "SALES_MANAGER";
  const me = await prisma.user.findUnique({ where: { id: user.id }, select: { branchId: true, branch: { select: { name: true } } } });

  // Team Leader: their Sales Officers. Sales Manager: every Sales Officer of the branch.
  const officers = await prisma.user.findMany({
    where: isManager
      ? { role: "SALES_OFFICER", branchId: me?.branchId ?? "-" }
      : { role: "SALES_OFFICER", teamLeaderId: user.id },
    orderBy: [{ teamLeader: { name: "asc" } }, { name: "asc" }],
    select: { id: true, name: true, isActive: true, teamLeader: { select: { name: true } } },
  });

  const grouped = await prisma.lead.groupBy({
    by: ["salesOfficerId", "soStatus"],
    where: { AND: [leadScope(user), { salesOfficerId: { in: officers.map((o) => o.id) } }] },
    _count: { _all: true },
  });
  const perSo = new Map<string, Counts>();
  const team = empty();
  for (const g of grouped) {
    if (!g.salesOfficerId) continue;
    const c = perSo.get(g.salesOfficerId) ?? empty();
    const stage = g.soStatus ?? "FRESH";
    c[stage] += g._count._all;
    c.total += g._count._all;
    team[stage] += g._count._all;
    team.total += g._count._all;
    perSo.set(g.salesOfficerId, c);
  }

  const cards: { label: string; value: number; icon: LucideIcon; href: string }[] = [
    { label: "Leads with the team", value: team.total, icon: List, href: "/leads" },
    { label: "Follow-up", value: team.FOLLOW_UP, icon: CalendarClock, href: "/leads?status=FOLLOW_UP" },
    { label: "Booked", value: team.BOOKED, icon: BadgeCheck, href: "/leads?status=BOOKED" },
    { label: "Retailed", value: team.RETAILED, icon: Car, href: "/leads?status=RETAILED" },
    { label: "Lost", value: team.LOST, icon: XCircle, href: "/leads?status=LOST" },
  ];

  return (
    <div>
      <h1 className="text-2xl font-semibold">Welcome, {user.name.split(" ")[0]}</h1>
      <p className="mt-1 text-sm text-slate-500">
        <span className="font-medium text-slate-700">{ROLE_LABELS[user.role]}</span>
        {me?.branch && <> · {me.branch.name}</>}
      </p>

      <div className="mt-6 grid gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <Link key={c.label} href={c.href} className="card flex items-start justify-between p-4 transition-shadow hover:shadow-md">
              <div>
                <p className="text-sm text-slate-500">{c.label}</p>
                <p className="mt-2 text-3xl font-semibold">{c.value}</p>
              </div>
              <span className="grid h-9 w-9 place-items-center rounded-lg bg-brand-50 text-brand-600"><Icon size={18} /></span>
            </Link>
          );
        })}
      </div>

      <div className="card mt-6 overflow-x-auto">
        <h2 className="border-b border-slate-200 px-4 py-3 font-semibold">Sales Officers</h2>
        <table className="w-full whitespace-nowrap text-sm">
          <thead className="bg-slate-50 text-left text-xs font-medium uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-3">Sales Officer</th>
              {isManager && <th className="px-4 py-3">Team Leader</th>}
              <th className="px-4 py-3 text-right">Leads</th>
              <th className="px-4 py-3 text-right">Fresh</th>
              <th className="px-4 py-3 text-right">Follow-up</th>
              <th className="px-4 py-3 text-right">Booked</th>
              <th className="px-4 py-3 text-right">Retailed</th>
              <th className="px-4 py-3 text-right">Lost</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {officers.map((o) => {
              const c = perSo.get(o.id) ?? empty();
              return (
                <tr key={o.id}>
                  <td className="px-4 py-3 font-medium text-slate-900">
                    {o.name}
                    {!o.isActive && <span className="ml-2 text-xs font-normal text-slate-400">(disabled)</span>}
                  </td>
                  {isManager && <td className="px-4 py-3 text-slate-600">{o.teamLeader?.name ?? "—"}</td>}
                  <td className="px-4 py-3 text-right font-medium">{c.total}</td>
                  <td className="px-4 py-3 text-right text-slate-600">{c.FRESH}</td>
                  <td className="px-4 py-3 text-right text-slate-600">{c.FOLLOW_UP}</td>
                  <td className="px-4 py-3 text-right text-slate-600">{c.BOOKED}</td>
                  <td className="px-4 py-3 text-right text-slate-600">{c.RETAILED}</td>
                  <td className="px-4 py-3 text-right text-slate-600">{c.LOST}</td>
                </tr>
              );
            })}
            {officers.length === 0 && (
              <tr>
                <td colSpan={isManager ? 8 : 7} className="px-4 py-8 text-center text-slate-500">
                  No Sales Officers {isManager ? "in this branch" : "in your team"} yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
