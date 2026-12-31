import { cachedCacKpiCounts, countLeads } from "@/lib/lead-counts";
import { prisma } from "@/lib/db";
import { FollowUps } from "../leads/follow-ups/follow-ups";
import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { Bell, CalendarClock, Inbox, List, Plus, type LucideIcon } from "lucide-react";
import { formatDateTime, startOfMonthIST, startOfTodayIST, startOfTomorrowIST, todayIST } from "@/lib/dates";
import { getQualifiedOptions } from "@/lib/lead-form-options";
import { leadScope } from "@/lib/leads";
import { leadNo, leadSourceLabel } from "@/lib/lead-options";
import { LeadsView, type LeadsSearchParams } from "../leads/leads-view";
import { AddLeadForm } from "../leads/new/add-lead-form";
import { markLeadNotification } from "./actions";

type View = "fresh" | "followups" | "all" | "add" | "notifications";
const VIEWS: View[] = ["fresh", "followups", "all", "add", "notifications"];

const notificationSelect = {
  id: true,
  createdAt: true,
  message: true,
  enquiryDetail: true,
  enquiryPhone: true,
  lead: { select: { id: true, name: true, phone: true, source: true, leadSubSource: true, additionalSources: true } },
  matchedLead: { select: { id: true, name: true, phone: true, source: true, leadSubSource: true, additionalSources: true, status: true } },
} satisfies Prisma.LeadNotificationSelect;
type NotificationItem = Prisma.LeadNotificationGetPayload<{ select: typeof notificationSelect }>;

/**
 * CAC home: compact KPIs, quick actions that switch the list below (same page, no navigation menu),
 * and Fresh Leads by default.
 */
export async function CacDashboard({ user, params }: { user: { id: string; name: string; role: string }; params: LeadsSearchParams }) {
  const view: View = VIEWS.includes(params.view as View) ? (params.view as View) : "fresh";
  const scope = leadScope(user);
  const count = (where: Prisma.LeadWhereInput) => countLeads({ AND: [scope, where] });
  const open: Prisma.LeadWhereInput = { status: { in: ["PENDING", "QUALIFIED"] } };
  const today = startOfTodayIST();
  const tomorrow = startOfTomorrowIST();
  const month = startOfMonthIST();

  const day = todayIST();
  const [fresh, dueToday, overdue, pending, qualified, lost, notificationCount, kpi] = await Promise.all([
    count({ status: "FRESH" }),
    count({ ...open, nextFollowUpAt: { gte: today, lt: tomorrow } }),
    count({ ...open, nextFollowUpAt: { lt: today } }),
    count({ status: "PENDING" }),
    count({ status: "QUALIFIED", qualifiedAt: { gte: month } }),
    count({ status: "LOST", lastActionAt: { gte: month } }),
    prisma.leadNotification.count({ where: { recipientId: user.id } }),
    cachedCacKpiCounts(user.id, day),
  ]);
  const notifications = view === "notifications"
    ? await prisma.leadNotification.findMany({ where: { recipientId: user.id }, orderBy: { createdAt: "desc" }, select: notificationSelect })
    : [];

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
    { view: "followups", label: "Follow-ups", icon: CalendarClock, badge: dueToday + overdue, badgeTone: overdue ? "bg-red-600 text-white" : undefined },
    { view: "all", label: "All Leads", icon: List },
    { view: "add", label: "Add Lead", icon: Plus },
    { view: "notifications", label: "Notifications", icon: Bell, badge: notificationCount, badgeTone: notificationCount ? "bg-amber-100 text-amber-900" : undefined },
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

      <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
        <div className="card px-3 py-2">
          <p className="truncate text-[11px] font-medium uppercase tracking-wide text-slate-500">Used car (month)</p>
          <p className="text-xl font-semibold leading-tight">{kpi.usedCarMonth}</p>
        </div>
        <div className="card px-3 py-2">
          <p className="truncate text-[11px] font-medium uppercase tracking-wide text-slate-500">MTD assigned</p>
          <p className="text-xl font-semibold leading-tight">{kpi.mtdAssigned}</p>
        </div>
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
          <FollowUps user={user} params={{ ...params, view }} embedded />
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
        {view === "notifications" && <Notifications rows={notifications} />}
      </div>
    </div>
  );
}

function Notifications({ rows }: { rows: NotificationItem[] }) {
  if (!rows.length) return <div className="card px-4 py-10 text-center text-sm text-slate-500">No pending lead notifications.</div>;
  return <section aria-label="Lead notifications" className="space-y-3">
    {rows.map(notification => (
      <article key={notification.id} className="card p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-slate-900">{notification.message || "A previous pending lead has a new enquiry"}</p>
            <p className="mt-1 text-xs text-slate-500">{formatDateTime(notification.createdAt)}</p>
          </div>
          <form action={markLeadNotification.bind(null, notification.id)}>
            <button type="submit" className="btn-secondary">Mark</button>
          </form>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className="rounded-md bg-slate-50 p-3">
            <p className="text-xs font-medium text-slate-500">Existing lead</p>
            <Link href={`/leads/${notification.matchedLead.id}`} className="mt-1 inline-block font-medium text-brand-700 hover:underline">
              {leadNo(notification.matchedLead.id)} · {notification.matchedLead.name}
            </Link>
            <p className="mt-1 text-sm text-slate-600">{notification.matchedLead.phone} · {leadSourceLabel(notification.matchedLead.source, notification.matchedLead.leadSubSource, notification.matchedLead.additionalSources)}</p>
          </div>
          {notification.lead ? (
            <div className="rounded-md border border-slate-200 p-3">
              <p className="text-xs font-medium text-slate-500">New enquiry</p>
              <p className="mt-1 font-medium text-slate-800">{leadNo(notification.lead.id)} · {notification.lead.name}</p>
              <p className="mt-1 text-sm text-slate-600">{notification.lead.phone} · {leadSourceLabel(notification.lead.source, notification.lead.leadSubSource, notification.lead.additionalSources)}</p>
            </div>
          ) : (
            <div className="rounded-md border border-slate-200 p-3">
              <p className="text-xs font-medium text-slate-500">New enquiry (not created)</p>
              <p className="mt-1 font-medium text-slate-800">{notification.enquiryDetail || "Enquiry blocked by a duplicate rule"}</p>
              {notification.enquiryPhone && <p className="mt-1 text-sm text-slate-600">{notification.enquiryPhone}</p>}
            </div>
          )}
        </div>
      </article>
    ))}
  </section>;
}

async function AddLead({ role }: { role: string }) {
  const [options, dbSources] = await Promise.all([
    getQualifiedOptions(),
    prisma.source.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
      select: {
        id: true, name: true,
        subSources: { where: { isActive: true }, orderBy: { name: "asc" }, select: { id: true, name: true } },
      },
    }),
  ]);
  return (
    <div className="mx-auto max-w-3xl">
      <p className="text-sm text-slate-500">
        Add a lead you have already spoken to. It is saved as Qualified and handed to the Sales Officer you choose.
      </p>
      <AddLeadForm role={role} options={options} cacs={[]} today={todayIST()} cancelHref="/dashboard" dbSources={dbSources} />
    </div>
  );
}
