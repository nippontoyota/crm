import { countLeads } from "@/lib/lead-counts";
import Link from "next/link";
import type { Prisma } from "@prisma/client";
import {
  AlertTriangle, CalendarClock, CheckCircle2, Clock, List, Plus, Upload, UserX, XCircle, type LucideIcon,
} from "lucide-react";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { startOfMonthIST, startOfTodayIST, startOfTomorrowIST } from "@/lib/dates";
import { leadScope } from "@/lib/leads";
import { ROLE_LABELS } from "@/lib/roles";
import { AgentStats } from "../leads/agent-stats";
import type { LeadsSearchParams } from "../leads/leads-view";
import { CacDashboard } from "./cac-dashboard";
import { SoDashboard } from "./so-dashboard";
import { TeamDashboard } from "./team-dashboard";
import { VpDashboard } from "./vp-dashboard";

type Stat = { label: string; value: number; icon: LucideIcon; href?: string; tone?: string };

export default async function DashboardPage({ searchParams }: { searchParams: Promise<LeadsSearchParams> }) {
  const user = await requireUser();
  if (user.role === "CAC") return <CacDashboard user={user} params={await searchParams} />;
  if (user.role === "SALES_OFFICER") return <SoDashboard user={user} params={await searchParams} />;
  if (user.role === "TEAM_LEADER" || user.role === "SALES_MANAGER") return <TeamDashboard user={{ ...user, role: user.role }} />;
  if (user.role === "VP_SALES") return <VpDashboard user={{ ...user, role: user.role }} />;
  if (user.role === "CLUSTER_HEAD") {
    const me = await prisma.user.findUnique({
      where: { id: user.id },
      select: { clusterId: true, cluster: { select: { name: true } } },
    });
    if (!me?.clusterId) return (
      <div className="card mx-auto mt-10 max-w-md p-8 text-center">
        <h1 className="text-lg font-semibold">No cluster assigned</h1>
        <p className="mt-2 text-sm text-slate-500">Ask an admin to assign a cluster to your account.</p>
      </div>
    );
    return <VpDashboard user={{ ...user, role: user.role }} clusterId={me.clusterId} clusterName={me.cluster?.name ?? undefined} />;
  }
  if (user.role === "USED_CARS") {
    const scope = leadScope(user);
    const count = (where: Prisma.LeadWhereInput) => countLeads({ AND: [scope, where] });
    const [open, qualified, lost] = await Promise.all([
      count({ status: { in: ["PENDING", "QUALIFIED"] } }),
      count({ status: "QUALIFIED" }),
      count({ status: "LOST" }),
    ]);
    const stats: Stat[] = [
      { label: "Open used-car leads", value: open, icon: Clock, href: "/leads" },
      { label: "Qualified", value: qualified, icon: CheckCircle2, href: "/leads?status=QUALIFIED" },
      { label: "Lost", value: lost, icon: XCircle, href: "/leads?status=LOST" },
    ];
    return (
      <div>
        <h1 className="text-2xl font-semibold">Welcome, {user.name.split(" ")[0]}</h1>
        <p className="mt-1 text-sm text-slate-500">Signed in as <span className="font-medium text-slate-700">{ROLE_LABELS[user.role]}</span></p>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {stats.map((s) => {
            const Icon = s.icon;
            return (
              <Link key={s.label} href={s.href!} className="card p-5 transition-shadow hover:shadow-md">
                <div className="flex items-center justify-between">
                  <p className="text-sm text-slate-500">{s.label}</p>
                  <span className="grid h-9 w-9 place-items-center rounded-lg bg-brand-50 text-brand-600"><Icon size={18} /></span>
                </div>
                <p className="mt-3 text-3xl font-semibold">{s.value}</p>
              </Link>
            );
          })}
        </div>
      </div>
    );
  }
  if (user.role === "MARKETING_AGENT") {
    return (
      <div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold">Welcome, {user.name.split(" ")[0]}</h1>
            <p className="mt-1 text-sm text-slate-500">
              Signed in as <span className="font-medium text-slate-700">{ROLE_LABELS[user.role]}</span>
            </p>
          </div>
          <div className="flex gap-3">
            <Link href="/leads" className="btn-secondary"><List size={16} /> My leads</Link>
            <Link href="/leads/new" className="btn-primary"><Plus size={16} /> Add lead</Link>
          </div>
        </div>
        <AgentStats userId={user.id} />
      </div>
    );
  }

  const scope = leadScope(user);
  const count = (where: Prisma.LeadWhereInput) => countLeads({ AND: [scope, where] });
  const open: Prisma.LeadWhereInput = { status: { in: ["PENDING", "QUALIFIED"] } };
  const month = startOfMonthIST();

  let stats: Stat[] = [];
  let quick: { href: string; label: string; icon: LucideIcon }[] = [];

  if (user.role === "ADMIN" || user.role === "SUB_ADMIN") {
    const [due, overdue, pending, qualifiedMonth, lostMonth, unassigned] = await Promise.all([
      count({ ...open, nextFollowUpAt: { gte: startOfTodayIST(), lt: startOfTomorrowIST() } }),
      count({ ...open, nextFollowUpAt: { lt: startOfTodayIST() } }),
      count({ status: "PENDING" }),
      count({ status: "QUALIFIED", qualifiedAt: { gte: month } }),
      count({ status: "LOST", lastActionAt: { gte: month } }),
      count({ cacId: null }),
    ]);
    stats = [
      { label: "Follow-ups due today", value: due, icon: CalendarClock, href: "/leads/follow-ups?due=today" },
      { label: "Overdue follow-ups", value: overdue, icon: AlertTriangle, href: "/leads/follow-ups?due=overdue", tone: overdue ? "text-red-600" : undefined },
      { label: "Pending", value: pending, icon: Clock, href: "/leads?status=PENDING" },
      { label: "Qualified this month", value: qualifiedMonth, icon: CheckCircle2, href: "/leads?status=QUALIFIED", tone: "text-emerald-700" },
      { label: "Lost this month", value: lostMonth, icon: XCircle, href: "/leads?status=LOST" },
    ];
    stats.push({ label: "Unassigned leads", value: unassigned, icon: UserX, href: "/leads?cac=none", tone: unassigned ? "text-amber-600" : undefined });
    quick = [
      { href: "/leads/upload", label: "Leads Assign", icon: Upload },
      { href: "/leads/new", label: "Add a lead", icon: Plus },
      { href: "/leads", label: "All leads", icon: List },
      { href: "/dashboard/upload-to-icrop", label: "Upload to i-CROP", icon: CalendarClock },
    ];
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
