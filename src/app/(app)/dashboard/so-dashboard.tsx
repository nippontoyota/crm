import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { CalendarClock, Inbox, List, type LucideIcon } from "lucide-react";
import { prisma } from "@/lib/db";
import { startOfMonthIST, startOfTodayIST, startOfTomorrowIST } from "@/lib/dates";
import { leadScope } from "@/lib/leads";
import { LeadsView, type LeadsSearchParams } from "../leads/leads-view";

type View = "fresh" | "followups" | "all";
const VIEWS: View[] = ["fresh", "followups", "all"];

/** Leads with an SO follow-up date (Follow-up, and Lost which also asks for a follow-up date). */
const SO_OPEN: Prisma.LeadWhereInput = { soStatus: { in: ["FOLLOW_UP", "LOST"] } };

/**
 * Sales Officer home, laid out like the CAC one: compact KPIs, quick actions that switch the list
 * below on the same page, and Fresh Leads (handed over by the call centre) by default.
 */
export async function SoDashboard({ user, params }: { user: { id: string; name: string; role: string }; params: LeadsSearchParams }) {
  const view: View = VIEWS.includes(params.view as View) ? (params.view as View) : "fresh";
  const scope = leadScope(user);
  const count = (where: Prisma.LeadWhereInput) => prisma.lead.count({ where: { AND: [scope, where] } });
  const today = startOfTodayIST();
  const tomorrow = startOfTomorrowIST();
  const month = startOfMonthIST();

  const [fresh, dueToday, overdue, followUp, booked, retailed] = await Promise.all([
    count({ soStatus: "FRESH" }),
    count({ ...SO_OPEN, soNextFollowUpAt: { gte: today, lt: tomorrow } }),
    count({ ...SO_OPEN, soNextFollowUpAt: { lt: today } }),
    count({ soStatus: "FOLLOW_UP" }),
    count({ bookedAt: { gte: month } }),
    count({ retailedAt: { gte: month } }),
  ]);

  const kpis: { label: string; value: number; href: string; tone?: string }[] = [
    { label: "Fresh", value: fresh, href: "?view=fresh" },
    { label: "Due today", value: dueToday, href: "?view=followups&due=today", tone: dueToday ? "text-amber-600" : undefined },
    { label: "Overdue", value: overdue, href: "?view=followups&due=overdue", tone: overdue ? "text-red-600" : undefined },
    { label: "Follow-up", value: followUp, href: "?view=all&status=FOLLOW_UP" },
    { label: "Booked (month)", value: booked, href: "?view=all&status=BOOKED", tone: "text-violet-700" },
    { label: "Retailed (month)", value: retailed, href: "?view=all&status=RETAILED", tone: "text-emerald-700" },
  ];

  const actions: { view: View; label: string; icon: LucideIcon; badge?: number; badgeTone?: string }[] = [
    { view: "fresh", label: "Fresh Leads", icon: Inbox, badge: fresh },
    { view: "followups", label: "Today's Follow-ups", icon: CalendarClock, badge: dueToday + overdue, badgeTone: overdue ? "bg-red-600 text-white" : undefined },
    { view: "all", label: "All Leads", icon: List },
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
            baseWhere={{ soStatus: "FRESH" }}
            params={{ ...params, view }}
            orderBy={[{ soAssignedAt: "asc" }, { id: "asc" }]}
            showStatusFilter={false}
            className=""
            emptyTitle="No fresh leads"
            emptyDescription="Leads qualified by the call centre team for you will appear here."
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
      baseWhere={{ ...SO_OPEN, soNextFollowUpAt: due[key] }}
      params={params}
      orderBy={[{ soNextFollowUpAt: "asc" }, { id: "asc" }]}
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
