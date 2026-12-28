import { newestAssigned } from "@/lib/team-lead-order";
import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { ArrowLeft } from "lucide-react";
import { SoHeader } from "./so-header";
import { LocalSalesList } from "./local-sales-list";
import { DATE_FILTERS, VIEWS, type View } from "@/lib/so-views";
import { prisma } from "@/lib/db";
import { salesListSelect, LOCAL_LIMIT } from "@/lib/sales-list";
import { cachedSalesCounts } from "@/lib/lead-counts";
import { dateRangeFrom, startOfTodayIST, startOfTomorrowIST, todayIST } from "@/lib/dates";
import { getQualifiedOptions } from "@/lib/lead-form-options";
import { LeadsView, type LeadsSearchParams } from "../leads/leads-view";
import { AddLeadForm } from "../leads/new/add-lead-form";

/** Leads the Sales Officer still has to follow up. Lost leads have no next follow-up. */
const SO_OPEN: Prisma.LeadWhereInput = { soStatus: "FOLLOW_UP" };

/**
 * Sales Officer home: KPI cards, a section bar that switches the list below on the same page,
 * and Fresh Leads (handed over by the call centre) by default.
 */
export async function SoDashboard({ user, params }: { user: { id: string; name: string; role: string }; params: LeadsSearchParams }) {
  const view: View = VIEWS.includes(params.view as View) ? (params.view as View) : "fresh";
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
  const range = (section: keyof typeof DATE_FILTERS) => dateRangeFrom(view === section ? params : {});
  const day = todayIST();
  const counts = await cachedSalesCounts(user.id, day, range("all"), range("booked"), range("retailed"));
  if (counts.total <= LOCAL_LIMIT) {
    // Never filter a partial result locally, even if the cached total was stale.
    const leads = await prisma.lead.findMany({
      where: { salesOfficerId: user.id }, select: salesListSelect, take: LOCAL_LIMIT + 1,
    });
    if (leads.length <= LOCAL_LIMIT) {
      return <LocalSalesList leads={leads} name={user.name} day={day} loadedAt={Date.now()} />;
    }
  }
  const { dueToday, overdue } = counts;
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


  return (
    <div>
      <SoHeader name={user.name} view={view} counts={counts} />
      <div className="mt-4">
        {view === "fresh" &&
          list({ soStatus: "FRESH" }, newestAssigned, "No fresh leads", "Leads qualified by the call centre team for you will appear here.")}
        {view === "followups" && <FollowUps user={user} params={{ ...params, view }} counts={{ all: dueToday + overdue, today: dueToday, overdue }} />}
        {view === "all" && list({}, [{ id: "desc" }], "No leads found", "Try changing the dates or filters.")}
        {view === "booked" && list({ soStatus: "BOOKED" }, [{ bookedAt: "desc" }], "No bookings found", "Try changing the dates.")}
        {view === "retailed" && list({ soStatus: "RETAILED" }, [{ retailedAt: "desc" }], "No retails found", "Try changing the dates.")}
        {view === "lost" && list({ soStatus: { in: ["LOST", "BOOKING_CANCELLED"] } }, [{ soLastActionAt: "desc" }, { id: "desc" }], "No lost leads")}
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
