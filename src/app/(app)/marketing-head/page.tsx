/* eslint-disable react/no-unescaped-entities */
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { formatDate, todayIST } from "@/lib/dates";
import { PageHeader } from "@/components/page-header";
import { PlanForm } from "./plan-form";

type Tab = "reports" | "plan";

export default async function MarketingHeadPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const user = await requireUser();
  if (user.role !== "MARKETING_BRANCH_HEAD" && user.role !== "ADMIN") redirect("/dashboard");
  if (user.role === "MARKETING_BRANCH_HEAD" && !user.branchId) {
    return (
      <div className="card p-6">
        <p>Your account has no branch. Ask the admin to set it under Users → Edit details.</p>
      </div>
    );
  }
  const branchId = user.branchId!;

  const sp = await searchParams;
  const tab: Tab = sp.tab === "plan" ? "plan" : "reports";

  const [branch, categories, plans, agents] = await Promise.all([
    prisma.branch.findUnique({ where: { id: branchId }, select: { name: true } }),
    prisma.marketingCategory.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
      include: { subCategories: { where: { isActive: true }, orderBy: { name: "asc" }, select: { id: true, name: true } } },
    }),
    prisma.marketingPlan.findMany({
      where: { branchId },
      orderBy: [{ fromDate: "desc" }, { createdAt: "desc" }],
      take: 30,
      include: { subCategory: { select: { name: true, category: { select: { name: true } } } } },
    }),
    prisma.user.findMany({
      where: { role: "MARKETING_AGENT", branchId },
      orderBy: { name: "asc" },
      select: { id: true, name: true, isActive: true },
    }),
  ]);

  // Report counts per marketing in-charge
  const leads = await prisma.lead.findMany({
    where: { createdById: { in: agents.map((a) => a.id) } },
    select: { id: true, createdById: true, status: true, bookedAt: true, retailedAt: true },
  });
  type Row = { id: string; name: string; isActive: boolean; punched: number; qualified: number; booking: number; retail: number };
  const rows: Row[] = agents.map((a) => {
    const my = leads.filter((l) => l.createdById === a.id);
    const booking = my.filter((l) => l.bookedAt || l.retailedAt).length;
    const retail = my.filter((l) => l.retailedAt).length;
    return {
      id: a.id, name: a.name, isActive: a.isActive,
      punched: my.length,
      qualified: my.filter((l) => ["QUALIFIED", "BOOKED", "RETAILED"].includes(l.status)).length,
      booking, retail,
    };
  });

  const totals = rows.reduce((t, r) => ({
    punched: t.punched + r.punched, qualified: t.qualified + r.qualified,
    booking: t.booking + r.booking, retail: t.retail + r.retail,
  }), { punched: 0, qualified: 0, booking: 0, retail: 0 });

  return (
    <div>
      <PageHeader
        crumb="Marketing"
        title="Marketing Branch Head"
        description={`Branch: ${branch?.name ?? "—"} · ${agents.length} Marketing in-charge${agents.length === 1 ? "" : "s"}`}
      />

      <div className="mt-4 flex gap-2 border-b border-slate-200">
        <TabLink current={tab} name="reports" label="Reports" />
        <TabLink current={tab} name="plan" label="Plan" />
      </div>

      {tab === "reports" && (
        <div className="card mt-6 overflow-x-auto">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-200 px-4 py-3">
            <h2 className="font-semibold">Marketing in-charge performance</h2>
            <p className="text-xs text-slate-500">Leads created by each Marketing in-charge in this branch</p>
          </div>
          <table className="w-full whitespace-nowrap text-sm">
            <thead className="bg-slate-50 text-left text-xs font-medium uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Marketing in-charge</th>
                <th className="px-4 py-3 text-right">Punched</th>
                <th className="px-4 py-3 text-right">Qualified</th>
                <th className="px-4 py-3 text-right">Booking</th>
                <th className="px-4 py-3 text-right">Retail</th>
                <th className="px-4 py-3 text-right" title="Retail ÷ Punched">Conversion</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="px-4 py-3 font-medium text-slate-900">
                    {r.name}{r.isActive ? "" : " (disabled)"}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">{r.punched}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{r.qualified}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{r.booking}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{r.retail}</td>
                  <td className="px-4 py-3 text-right text-slate-600">{pct(r.retail, r.punched)}</td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-500">No Marketing in-charges under this branch.</td></tr>
              )}
            </tbody>
            {rows.length > 0 && (
              <tfoot className="border-t border-slate-200 bg-slate-50 font-semibold">
                <tr>
                  <td className="px-4 py-3">Total</td>
                  <td className="px-4 py-3 text-right tabular-nums">{totals.punched}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{totals.qualified}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{totals.booking}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{totals.retail}</td>
                  <td className="px-4 py-3 text-right">{pct(totals.retail, totals.punched)}</td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      )}

      {tab === "plan" && (
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <div className="card p-6">
            <h2 className="font-semibold">New marketing plan</h2>
            <p className="mt-1 text-xs text-slate-500">Marketing in-charges will see the T3DR ID as a dropdown when they add a lead that matches this plan's date range + category + sub-category.</p>
            <PlanForm categories={categories.map((c) => ({ id: c.id, name: c.name, subCategories: c.subCategories }))} today={todayIST()} />
          </div>
          <div className="card overflow-x-auto">
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-200 px-4 py-3">
              <h2 className="font-semibold">Recent plans</h2>
              <p className="text-xs text-slate-500">{plans.length} plan{plans.length === 1 ? "" : "s"}</p>
            </div>
            <table className="w-full whitespace-nowrap text-sm">
              <thead className="bg-slate-50 text-left text-xs font-medium uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">T3DR ID</th>
                  <th className="px-4 py-3">Dates</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3 text-right">Budget</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {plans.map((p) => (
                  <tr key={p.id}>
                    <td className="px-4 py-3 font-medium text-slate-900">{p.t3drId}</td>
                    <td className="px-4 py-3 text-slate-600">{formatDate(p.fromDate)} → {formatDate(p.toDate)}</td>
                    <td className="px-4 py-3 text-slate-600">{p.subCategory.category.name} · {p.subCategory.name}</td>
                    <td className="px-4 py-3 text-right tabular-nums">₹{Number(p.budget).toLocaleString("en-IN")}</td>
                  </tr>
                ))}
                {plans.length === 0 && (
                  <tr><td colSpan={4} className="px-4 py-8 text-center text-slate-500">No plans yet.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

function TabLink({ current, name, label }: { current: Tab; name: Tab; label: string }) {
  const active = current === name;
  return (
    <Link
      href={`/marketing-head?tab=${name}`}
      className={`-mb-px border-b-2 px-4 py-2 text-sm font-medium ${active ? "border-brand-600 text-brand-700" : "border-transparent text-slate-500 hover:text-slate-800"}`}
    >
      {label}
    </Link>
  );
}

function pct(n: number, d: number) {
  return d ? `${Math.round((n / d) * 100)}%` : "—";
}
