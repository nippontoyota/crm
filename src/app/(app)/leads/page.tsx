import Link from "next/link";
import { redirect } from "next/navigation";
import { Plus } from "lucide-react";
import { currentTLLeadsMTD } from "@/lib/tl-assignments";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { startOfTodayIST } from "@/lib/dates";
import { PageHeader } from "@/components/page-header";
import { AgentStats } from "./agent-stats";
import { LeadOverview } from "./lead-overview";
import { LeadsView, type LeadsSearchParams } from "./leads-view";

export default async function AllLeadsPage({ searchParams }: { searchParams: Promise<LeadsSearchParams> }) {
  const user = await requireUser();
  const params = await searchParams;

  // CAC and Sales Officers work from their dashboard, which has its own All Leads section.
  if (user.role === "CAC" || user.role === "SALES_OFFICER") {
    const qs = new URLSearchParams({ ...(params as Record<string, string>), view: "all" });
    redirect(`/dashboard?${qs}`);
  }

  const tlMTD = user.role === "TEAM_LEADER" && params.view === "tl-mtd";
  const isAdminLike = user.role === "ADMIN" || user.role === "SUB_ADMIN";
  const overview = isAdminLike ? await getAdminLeadOverview() : null;
  const titles: Partial<Record<typeof user.role, string>> = {
    ADMIN: "All Leads", SUB_ADMIN: "All Leads", MARKETING_AGENT: "My Leads", TEAM_LEADER: "Team Leads", SALES_MANAGER: "Branch Leads", VP_SALES: "All Leads", CLUSTER_HEAD: "Cluster Leads", USED_CARS: "Used Car Leads",
  };
  const descriptions: Partial<Record<typeof user.role, string>> = {
    ADMIN: "Browse and review every lead in the system.",
    SUB_ADMIN: "Browse and review every lead in the system.",
    MARKETING_AGENT: "Leads you have added. They are shared with the CAC team automatically.",
    TEAM_LEADER: "Overdue follow-ups first, then leads awaiting a Sales Officer (oldest first), then the newest assigned leads.",
    SALES_MANAGER: "Every lead of your branch.",
    VP_SALES: "Every lead across every branch and cluster.",
    CLUSTER_HEAD: "Every lead across the branches in your cluster.",
    USED_CARS: "Trade-in leads CACs have sent to Used Cars, across every branch.",
  };
  const title = titles[user.role] ?? "Leads";
  const description = descriptions[user.role];

  return (
    <div>
      <PageHeader
        crumb="Leads"
        title={tlMTD ? "MTD Leads" : title}
        description={tlMTD ? "Leads currently assigned to you that you received this month, including those awaiting a Sales Officer." : description}
        actions={
          <>
            {tlMTD && <Link href="/leads" className="btn-secondary">All team leads</Link>}
            {user.role === "MARKETING_AGENT" && (
              <Link href="/leads/new" className="btn-primary"><Plus size={16} /> Add lead</Link>
            )}
          </>
        }
      />
      {user.role === "MARKETING_AGENT" && <AgentStats userId={user.id} />}
      {overview && <LeadOverview {...overview} />}
      <LeadsView
        user={user}
        path="/leads"
        baseWhere={tlMTD ? currentTLLeadsMTD(user.id) : {}}
        params={params}
        orderBy={[{ id: "desc" }]}
        emptyTitle="No leads found"
        emptyDescription={params.q || params.status ? "Try changing the filters." : undefined}
      />
    </div>
  );
}

async function getAdminLeadOverview() {
  const today = startOfTodayIST();
  const [statusGroups, overdue, unassigned, clusterGroups, modelGroups] = await Promise.all([
    prisma.lead.groupBy({ by: ["status"], _count: { _all: true } }),
    prisma.lead.count({ where: { status: { in: ["QUALIFIED", "PENDING"] }, nextFollowUpAt: { lt: today } } }),
    prisma.lead.count({ where: { cacId: null } }),
    prisma.lead.groupBy({ by: ["branchId"], _count: { _all: true } }),
    prisma.lead.groupBy({ by: ["modelId"], _count: { _all: true } }),
  ]);
  const total = statusGroups.reduce((sum, group) => sum + group._count._all, 0);
  const statusCount = (status: string) => statusGroups.find(group => group.status === status)?._count._all ?? 0;
  const statuses = ["FRESH", "QUALIFIED", "PENDING", "LOST"].map(status => ({
    label: status[0] + status.slice(1).toLowerCase(),
    value: statusCount(status),
  }));

  const branchIds = clusterGroups.flatMap(group => group.branchId ? [group.branchId] : []);
  const modelIds = modelGroups.flatMap(group => group.modelId ? [group.modelId] : []);
  const [branches, models] = await Promise.all([
    branchIds.length ? prisma.branch.findMany({ where: { id: { in: branchIds } }, select: { id: true, cluster: { select: { name: true } } } }) : Promise.resolve([]),
    modelIds.length ? prisma.carModel.findMany({ where: { id: { in: modelIds } }, select: { id: true, name: true } }) : Promise.resolve([]),
  ]);
  const branchById = new Map(branches.map(branch => [branch.id, branch.cluster?.name ?? "No cluster"]));
  const clusterCounts = new Map<string, number>();
  for (const group of clusterGroups) {
    const label = group.branchId ? branchById.get(group.branchId) ?? "No cluster" : "No cluster";
    clusterCounts.set(label, (clusterCounts.get(label) ?? 0) + group._count._all);
  }
  const modelById = new Map(models.map(model => [model.id, model.name]));
  const modelCounts = new Map<string, number>();
  for (const group of modelGroups) {
    const label = group.modelId ? modelById.get(group.modelId) ?? "Not selected" : "Not selected";
    modelCounts.set(label, (modelCounts.get(label) ?? 0) + group._count._all);
  }
  const sortCounts = (counts: Map<string, number>) => [...counts].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value || a.label.localeCompare(b.label));

  return {
    total,
    overdue,
    unassigned,
    qualified: statusCount("QUALIFIED"),
    pending: statusCount("PENDING"),
    statuses,
    clusters: sortCounts(clusterCounts),
    models: sortCounts(modelCounts),
  };
}
