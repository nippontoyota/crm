import Link from "next/link";
import type { Prisma } from "@prisma/client";
import {
  AlertCircle, ArrowLeft, CalendarClock, CircleCheckBig, Clock, List, Plus, ShoppingBag, Star, Truck, User, XCircle, type LucideIcon,
} from "lucide-react";
import { prisma } from "@/lib/db";
import { dateRangeFrom, dateRangeWhere, startOfMonthIST, startOfTodayIST, startOfTomorrowIST, todayIST } from "@/lib/dates";
import { getQualifiedOptions } from "@/lib/lead-form-options";
import { leadScope } from "@/lib/leads";
import { LeadsView, type DateFilter, type LeadsSearchParams } from "../leads/leads-view";
import { AddLeadForm } from "../leads/new/add-lead-form";

type View = "fresh" | "followups" | "all" | "booked" | "retailed" | "lost" | "add";
const VIEWS: View[] = ["fresh", "followups", "all", "booked", "retailed", "lost", "add"];

/** Lists with a From/To filter, and the date each one goes by. */
const DATE_FILTERS = {
  all: { field: "soAssignedAt", label: "Assigned on" },
  booked: { field: "bookedAt", label: "Booked on" },
  retailed: { field: "retailedAt", label: "Retailed on" },
} satisfies Partial<Record<View, DateFilter>>;

/** Leads the Sales Officer still has to follow up. Lost leads have no next follow-up. */
const SO_OPEN: Prisma.LeadWhereInput = { soStatus: "FOLLOW_UP" };

/**
 * Sales Officer home: KPI cards, a section bar that switches the list below on the same page,
 * and Fresh Leads (handed over by the call centre) by default.
 */
export async function SoDashboard({ user, params }: { user: { id: string; name: string; role: string }; params: LeadsSearchParams }) {
  const view: View = VIEWS.includes(params.view as View) ? (params.view as View) : "fresh";
  const scope = leadScope(user);
  const count = (where: Prisma.LeadWhereInput) => prisma.lead.count({ where: { AND: [scope, where] } });
  const today = startOfTodayIST();
  const tomorrow = startOfTomorrowIST();
  const month = startOfMonthIST();

  // The section bar counts what its list shows: the picked dates for the open list, month to date for the others.
  const inRange = (v: keyof typeof DATE_FILTERS): Prisma.LeadWhereInput => ({
    [DATE_FILTERS[v].field]: dateRangeWhere(dateRangeFrom(view === v ? params : {})),
  });

  const [total, fresh, followUp, dueToday, overdue, booked, bookedMonth, retailed, retailedMonth, lost, allInRange, bookedInRange, retailedInRange] = await Promise.all([
    count({}),
    count({ soStatus: "FRESH" }),
    count({ soStatus: "FOLLOW_UP" }),
    count({ ...SO_OPEN, soNextFollowUpAt: { gte: today, lt: tomorrow } }),
    count({ ...SO_OPEN, soNextFollowUpAt: { lt: today } }),
    count({ soStatus: "BOOKED" }),
    count({ bookedAt: { gte: month } }),
    count({ soStatus: "RETAILED" }),
    count({ retailedAt: { gte: month } }),
    count({ soStatus: "LOST" }),
    count(inRange("all")),
    count({ soStatus: "BOOKED", ...inRange("booked") }),
    count({ soStatus: "RETAILED", ...inRange("retailed") }),
  ]);

  const kpis: { label: string; value: number; hint: string; icon: LucideIcon; view: View; allTime?: boolean }[] = [
    { label: "Total Assigned", value: total, hint: "All leads assigned to you", icon: User, view: "all", allTime: true },
    { label: "Follow-up", value: followUp, hint: "Awaiting follow-up", icon: Clock, view: "followups" },
    { label: "MTD Booked", value: bookedMonth, hint: `Open bookings: ${booked}`, icon: ShoppingBag, view: "booked" },
    { label: "Retailed", value: retailed, hint: `${retailedMonth} retailed this month`, icon: Truck, view: "retailed", allTime: true },
    { label: "Lost", value: lost, hint: "Unsuccessful leads", icon: AlertCircle, view: "lost" },
  ];

  const sections: { view: View; label: string; icon: LucideIcon; count: number; alert?: boolean }[] = [
    { view: "fresh", label: "Fresh Leads", icon: Star, count: fresh },
    { view: "followups", label: "Today's Follow-ups", icon: CalendarClock, count: dueToday + overdue, alert: overdue > 0 },
    { view: "all", label: "All Leads", icon: List, count: allInRange },
    { view: "booked", label: "Booked", icon: CircleCheckBig, count: bookedInRange },
    { view: "retailed", label: "Retailed", icon: Truck, count: retailedInRange },
    { view: "lost", label: "Lost", icon: XCircle, count: lost },
  ];

  const list = (baseWhere: Prisma.LeadWhereInput, orderBy: Prisma.LeadOrderByWithRelationInput[], emptyTitle: string, emptyDescription?: string) => (
    <LeadsView
      user={user}
      path="/dashboard"
      baseWhere={baseWhere}
      params={{ ...params, view }}
      orderBy={orderBy}
      showStatusFilter={view === "all"}
      dateFilter={view in DATE_FILTERS ? DATE_FILTERS[view as keyof typeof DATE_FILTERS] : undefined}
      className=""
      emptyTitle={emptyTitle}
      emptyDescription={emptyDescription}
    />
  );

  // Add Lead takes the whole page so the form is right in view.
  if (view === "add") {
    return (
      <div>
        <Link href="/dashboard" className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800">
          <ArrowLeft size={14} /> Dashboard
        </Link>
        <h1 className="mt-2 text-xl font-semibold">Add Lead</h1>
        <AddLead />
      </div>
    );
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-500">
          Welcome, <span className="font-medium text-slate-800">{user.name}</span>
        </p>
        <Link href="/dashboard?view=add" className="btn-primary">
          <Plus size={16} /> Add Lead
        </Link>
      </div>

      {/* KPI cards */}
      <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <Link
              key={k.label}
              href={`/dashboard?view=${k.view}${k.allTime ? "&from=&to=" : ""}`}
              scroll={false}
              className="card flex items-start justify-between gap-3 p-4 transition-shadow hover:shadow-md"
            >
              <div className="min-w-0">
                <p className="text-sm text-slate-500">{k.label}</p>
                <p className="mt-1 text-3xl font-semibold leading-none">{k.value}</p>
                <p className="mt-2 truncate text-xs text-slate-500">{k.hint}</p>
              </div>
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-600">
                <Icon size={20} />
              </span>
            </Link>
          );
        })}
      </div>

      {/* Section bar */}
      <nav className="card mt-4 grid grid-cols-3 gap-1 p-1.5 sm:grid-cols-6">
        {sections.map((s) => {
          const Icon = s.icon;
          const active = view === s.view;
          return (
            <Link
              key={s.view}
              href={`/dashboard?view=${s.view}`}
              scroll={false}
              className={`flex flex-col items-center gap-1 rounded-lg px-2 py-2.5 text-center text-sm font-medium transition ${
                active ? "bg-brand-600 text-white" : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              <Icon size={16} />
              <span className="leading-tight">{s.label}</span>
              <span
                className={`rounded-full px-2 text-xs font-semibold ${
                  s.alert ? "bg-red-600 text-white" : active ? "bg-white/25 text-white" : "bg-brand-100 text-brand-700"
                }`}
              >
                {s.count}
              </span>
            </Link>
          );
        })}
      </nav>

      <div className="mt-4">
        {view === "fresh" &&
          list({ soStatus: "FRESH" }, [{ soAssignedAt: "asc" }, { id: "asc" }], "No fresh leads", "Leads qualified by the call centre team for you will appear here.")}
        {view === "followups" && <FollowUps user={user} params={{ ...params, view }} counts={{ all: dueToday + overdue, today: dueToday, overdue }} />}
        {view === "all" && list({}, [{ id: "desc" }], "No leads found", "Try changing the dates or filters.")}
        {view === "booked" && list({ soStatus: "BOOKED" }, [{ bookedAt: "desc" }], "No bookings found", "Try changing the dates.")}
        {view === "retailed" && list({ soStatus: "RETAILED" }, [{ retailedAt: "desc" }], "No retails found", "Try changing the dates.")}
        {view === "lost" && list({ soStatus: "LOST" }, [{ soLastActionAt: "desc" }, { id: "desc" }], "No lost leads")}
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

async function AddLead() {
  const options = await getQualifiedOptions();
  return (
    <div className="mx-auto max-w-3xl">
      <p className="mt-1 text-sm text-slate-500">
        Add a walk-in, cold call or service reference customer. The lead stays with you and shows up in your follow-ups.
      </p>
      <AddLeadForm role="SALES_OFFICER" options={options} cacs={[]} today={todayIST()} cancelHref="/dashboard" />
    </div>
  );
}
