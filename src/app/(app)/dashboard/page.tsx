import Link from "next/link";
import type { Prisma } from "@prisma/client";
import {
  AlertTriangle, CalendarClock, CheckCircle2, Clock, Inbox, List, Plus, Upload, UserX, XCircle, type LucideIcon,
} from "lucide-react";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { startOfMonthIST, startOfTodayIST, startOfTomorrowIST } from "@/lib/dates";
import { leadScope } from "@/lib/leads";
import { ROLE_LABELS } from "@/lib/roles";
import type { LeadsSearchParams } from "../leads/leads-view";
import { CacDashboard } from "./cac-dashboard";

type Stat = { label: string; value: number; icon: LucideIcon; href?: string; tone?: string };

export default async function DashboardPage({ searchParams }: { searchParams: Promise<LeadsSearchParams> }) {
  const user = await requireUser();
  if (user.role === "CAC") return <CacDashboard user={user} params={await searchParams} />;

  const scope = leadScope(user);
  const count = (where: Prisma.LeadWhereInput) => prisma.lead.count({ where: { AND: [scope, where] } });
  const open: Prisma.LeadWhereInput = { status: { in: ["PENDING", "QUALIFIED"] } };
  const month = startOfMonthIST();

  let stats: Stat[] = [];
  let quick: { href: string; label: string; icon: LucideIcon }[] = [];

  if (user.role === "ADMIN") {
    const [fresh, due, overdue, pending, qualifiedMonth, lostMonth, unassigned] = await Promise.all([
      count({ status: "FRESH" }),
      count({ ...open, nextFollowUpAt: { gte: startOfTodayIST(), lt: startOfTomorrowIST() } }),
      count({ ...open, nextFollowUpAt: { lt: startOfTodayIST() } }),
      count({ status: "PENDING" }),
      count({ status: "QUALIFIED", qualifiedAt: { gte: month } }),
      count({ status: "LOST", lastActionAt: { gte: month } }),
      count({ cacId: null }),
    ]);
    stats = [
      { label: "Fresh leads", value: fresh, icon: Inbox, href: "/leads/fresh" },
      { label: "Follow-ups due today", value: due, icon: CalendarClock, href: "/leads/follow-ups?due=today" },
      { label: "Overdue follow-ups", value: overdue, icon: AlertTriangle, href: "/leads/follow-ups?due=overdue", tone: overdue ? "text-red-600" : undefined },
      { label: "Pending", value: pending, icon: Clock, href: "/leads?status=PENDING" },
      { label: "Qualified this month", value: qualifiedMonth, icon: CheckCircle2, href: "/leads?status=QUALIFIED", tone: "text-emerald-700" },
      { label: "Lost this month", value: lostMonth, icon: XCircle, href: "/leads?status=LOST" },
    ];
    stats.push({ label: "Unassigned leads", value: unassigned, icon: UserX, href: "/leads?cac=none", tone: unassigned ? "text-amber-600" : undefined });
    quick = [
      { href: "/leads/upload", label: "Upload leads from Excel", icon: Upload },
      { href: "/leads/new", label: "Add a lead", icon: Plus },
      { href: "/leads", label: "All leads", icon: List },
    ];
  } else if (user.role === "MARKETING_AGENT") {
    const [total, thisMonth, qualified] = await Promise.all([count({}), count({ createdAt: { gte: month } }), count({ status: "QUALIFIED" })]);
    stats = [
      { label: "Leads added this month", value: thisMonth, icon: Plus, href: "/leads" },
      { label: "Total leads added", value: total, icon: List, href: "/leads" },
      { label: "Qualified by CAC", value: qualified, icon: CheckCircle2, href: "/leads?status=QUALIFIED", tone: "text-emerald-700" },
    ];
    quick = [{ href: "/leads/new", label: "Add a lead", icon: Plus }];
  } else {
    const [total, thisMonth, hot] = await Promise.all([
      count({}),
      count({ qualifiedAt: { gte: month } }),
      count({ leadCategory: "Hot", status: "QUALIFIED" }),
    ]);
    stats = [
      { label: "Leads assigned to you", value: total, icon: List, href: "/leads" },
      { label: "Received this month", value: thisMonth, icon: Inbox, href: "/leads" },
      { label: "Hot leads", value: hot, icon: CheckCircle2, href: "/leads?category=Hot", tone: "text-red-600" },
    ];
    quick = [{ href: "/leads", label: "My leads", icon: List }];
  }

  return (
    <div>
      <h1 className="text-2xl font-semibold">Welcome, {user.name.split(" ")[0]}</h1>
      <p className="mt-1 text-sm text-slate-500">
        Signed in as <span className="font-medium text-slate-700">{ROLE_LABELS[user.role]}</span>
      </p>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((s) => {
          const Icon = s.icon;
          const body = (
            <>
              <div className="flex items-center justify-between">
                <p className="text-sm text-slate-500">{s.label}</p>
                <span className="grid h-9 w-9 place-items-center rounded-lg bg-brand-50 text-brand-600"><Icon size={18} /></span>
              </div>
              <p className={`mt-3 text-3xl font-semibold ${s.tone ?? ""}`}>{s.value}</p>
            </>
          );
          return s.href ? (
            <Link key={s.label} href={s.href} className="card p-5 transition-shadow hover:shadow-md">{body}</Link>
          ) : (
            <div key={s.label} className="card p-5">{body}</div>
          );
        })}
      </div>

      <div className="card mt-6 p-6">
        <h2 className="font-semibold">Quick actions</h2>
        <div className="mt-4 flex flex-wrap gap-3">
          {quick.map((q) => {
            const Icon = q.icon;
            return (
              <Link key={q.href} href={q.href} className="btn-secondary"><Icon size={16} /> {q.label}</Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}
