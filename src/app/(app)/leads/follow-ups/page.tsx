import type { Prisma } from "@prisma/client";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { startOfTodayIST, startOfTomorrowIST } from "@/lib/dates";
import { leadScope } from "@/lib/leads";
import { PageHeader } from "@/components/page-header";
import { LeadsView, type LeadsSearchParams } from "../leads-view";

export default async function FollowUpsPage({ searchParams }: { searchParams: Promise<LeadsSearchParams> }) {
  const user = await requireRole("CAC", "ADMIN");
  const params = await searchParams;

  const open: Prisma.LeadWhereInput = { status: { in: ["PENDING", "QUALIFIED"] } };
  const today = startOfTodayIST();
  const tomorrow = startOfTomorrowIST();
  const due = { all: { lt: tomorrow }, today: { gte: today, lt: tomorrow }, overdue: { lt: today } };
  const key = params.due === "today" || params.due === "overdue" ? params.due : "all";

  const scope = leadScope(user);
  const [all, todayCount, overdue] = await Promise.all(
    (["all", "today", "overdue"] as const).map((k) => prisma.lead.count({ where: { AND: [scope, open, { nextFollowUpAt: due[k] }] } })),
  );

  return (
    <div>
      <PageHeader crumb="Leads" title="Today's Follow-ups" description="Leads with a follow-up due today, plus any overdue ones. Most overdue first." />
      <LeadsView
        user={user}
        path="/leads/follow-ups"
        baseWhere={{ ...open, nextFollowUpAt: due[key] }}
        params={params}
        orderBy={[{ nextFollowUpAt: "asc" }, { id: "asc" }]}
        showStatusFilter={false}
        tabs={[
          { label: "All due", value: "", count: all },
          { label: "Today", value: "today", count: todayCount },
          { label: "Overdue", value: "overdue", count: overdue },
        ]}
        emptyTitle="You're all caught up"
        emptyDescription="No follow-ups due today."
      />
    </div>
  );
}
