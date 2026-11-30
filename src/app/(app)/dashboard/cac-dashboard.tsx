import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { CalendarClock, Inbox, List, Plus, type LucideIcon } from "lucide-react";
import { prisma } from "@/lib/db";
import { startOfMonthIST, startOfTodayIST, startOfTomorrowIST, todayIST } from "@/lib/dates";
import { getQualifiedOptions } from "@/lib/lead-form-options";
import { leadScope } from "@/lib/leads";
import { LeadsView, type LeadsSearchParams } from "../leads/leads-view";
import { AddLeadForm } from "../leads/new/add-lead-form";

type View = "fresh" | "followups" | "all" | "add";
const VIEWS: View[] = ["fresh", "followups", "all", "add"];

/**
 * CAC home: compact KPIs, quick actions that switch the list below (same page, no navigation menu),
 * and Fresh Leads by default.
 */
export async function CacDashboard({ user, params }: { user: { id: string; name: string; role: string }; params: LeadsSearchParams }) {
  const view: View = VIEWS.includes(params.view as View) ? (params.view as View) : "fresh";
  const scope = leadScope(user);
  const count = (where: Prisma.LeadWhereInput) => prisma.lead.count({ where: { AND: [scope, where] } });
  const open: Prisma.LeadWhereInput = { status: { in: ["PENDING", "QUALIFIED"] } };
  const today = startOfTodayIST();
  const tomorrow = startOfTomorrowIST();
  const month = startOfMonthIST();

  const [fresh, dueToday, overdue, pending, qualified, lost] = await Promise.all([
    count({ status: "FRESH" }),
    count({ ...open, nextFollowUpAt: { gte: today, lt: tomorrow } }),
    count({ ...open, nextFollowUpAt: { lt: today } }),
    count({ status: "PENDING" }),
    count({ status: "QUALIFIED", qualifiedAt: { gte: month } }),
    count({ status: "LOST", lastActionAt: { gte: month } }),
  ]);

  const kpis: { label: string; value: number; href: string; tone?: string }[] = [
    { label: "Fresh", value: fresh, href: "?view=fresh" },
    { label: "Due today", value: dueToday, href: "?view=followups&due=today", tone: dueToday ? "text-amber-600" : undefined },
    { label: "Overdue", value: overdue, href: "?view=followups&due=overdue", tone: overdue ? "text-red-600" : undefined },
    { label: "Pending", value: pending, href: "?view=all&status=PENDING" },
    { label: "Qualified (month)", value: qualified, href: "?view=all&status=QUALIFIED", tone: "text-emerald-700" },
    { label: "Lost (month)", value: lost, href: "?view=all&status=LOST" },
  ];

  const actions: { view: View; label: string; icon: LucideIcon; badge?: number; badgeTone?: string }[] = [
    { view: "fresh", label: "Fresh Leads", icon: Inbox, badge: fresh },
    { view: "followups", label: "Today's Follow-ups", icon: CalendarClock, badge: dueToday + overdue, badgeTone: overdue ? "bg-red-600 text-white" : undefined },
    { view: "all", label: "All Leads", icon: List },
    { view: "add", label: "Add Lead", icon: Plus },
  ];

  return (
    <div>
      <p className="text-sm text-slate-500">
        Welcome, <span className="font-medium text-slate-800">{user.name}</span>
      </p>

      <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-6">
        {kpis.map((k) => (
          <Link key={k.label} href={`/dashboard${k.href}`} scroll={false} className="card px-3 py-2 transition-shadow hover:shadow-md">
            <p className="truncate text-[11px] font-medium uppercase tracking-wide text-slate-500">{k.label}</p>
            <p className={`text-xl font-semibold leading-tight ${k.tone ?? ""}`}>{k.value}</p>
          </Link>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {actions.map((a) => {
          const Icon = a.icon;
          const active = view === a.view;
          return (
            <Link
              key={a.view}
              href={`/dashboard?view=${a.view}`}
              scroll={false}
              className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-sm font-medium shadow-xs ${
                active ? "border-brand-600 bg-brand-600 text-white" : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              <Icon size={16} />
              {a.label}
              {!!a.badge && (
                <span className={`rounded-full px-1.5 text-xs font-semibold ${a.badgeTone ?? (active ? "bg-white/25 text-white" : "bg-brand-100 text-brand-700")}`}>
                  {a.badge}
                </span>
              )}
            </Link>
          );
        })}
      </div>

      <div className="mt-4">
        {view === "fresh" && (
          <LeadsView
            user={user}
            path="/dashboard"
            baseWhere={{ status: "FRESH" }}
            params={{ ...params, view }}
            orderBy={[{ assignedAt: "asc" }, { id: "asc" }]}
            showStatusFilter={false}
            className=""
            emptyTitle="No fresh leads"
            emptyDescription="New leads will appear here as soon as they are assigned to you."
          />
        )}
        {view === "followups" && (
          <FollowUps user={user} params={{ ...params, view }} counts={{ all: dueToday + overdue, today: dueToday, overdue }} />
        )}
        {view === "all" && (
          <LeadsView
            user={user}
            path="/dashboard"
            baseWhere={{}}
            params={{ ...params, view }}
            orderBy={[{ id: "desc" }]}
            className=""
            emptyTitle="No leads found"
            emptyDescription={params.q || params.status ? "Try changing the filters." : undefined}
          />
        )}
        {view === "add" && <AddLead role={user.role} />}
      </div>
    </div>
  );
}

function FollowUps({
  user, params, counts,
}: { user: { id: string; role: string }; params: LeadsSearchParams; counts: { all: number; today: number; overdue: number } }) {
  const today = startOfTodayIST();
  const tomorrow = startOfTomorrowIST();
  const due = { all: { lt: tomorrow }, today: { gte: today, lt: tomorrow }, overdue: { lt: today } };
  const key = params.due === "today" || params.due === "overdue" ? params.due : "all";
  return (
    <LeadsView
      user={user}
      path="/dashboard"
      baseWhere={{ status: { in: ["PENDING", "QUALIFIED"] }, nextFollowUpAt: due[key] }}
      params={params}
      orderBy={[{ nextFollowUpAt: "asc" }, { id: "asc" }]}
      showStatusFilter={false}
      className=""
      tabs={[
        { label: "All due", value: "", count: counts.all },
        { label: "Today", value: "today", count: counts.today },
        { label: "Overdue", value: "overdue", count: counts.overdue },
      ]}
      emptyTitle="You're all caught up"
      emptyDescription="No follow-ups due today."
    />
  );
}

async function AddLead({ role }: { role: string }) {
  const options = await getQualifiedOptions();
  return (
    <div className="mx-auto max-w-3xl">
      <p className="text-sm text-slate-500">
        Add a lead you have already spoken to. It is saved as Qualified and handed to the Sales Officer you choose.
      </p>
      <AddLeadForm role={role} options={options} cacs={[]} today={todayIST()} cancelHref="/dashboard" />
    </div>
  );
}
