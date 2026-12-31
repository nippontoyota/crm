import { adminFollowUpPeriods, adminFollowUpTabs, followUpTabs } from "@/lib/follow-up-tabs";
import { LeadsView, type LeadsSearchParams } from "../leads-view";

export function FollowUps({ user, params, embedded = false }: {
  user: { id: string; role: string };
  params: LeadsSearchParams;
  embedded?: boolean;
}) {
  const isAdminLike = user.role === "ADMIN" || user.role === "SUB_ADMIN";
  const tabs = isAdminLike ? adminFollowUpTabs() : followUpTabs();
  const periods = isAdminLike ? adminFollowUpPeriods() : undefined;
  const selected = tabs.find(tab => tab.value === params.due) ?? tabs[0];
  return (
    <LeadsView
      user={user}
      path={embedded ? "/dashboard" : "/leads/follow-ups"}
      className={embedded ? "" : "mt-6"}
      baseWhere={isAdminLike ? {
        OR: [
          { status: { in: ["PENDING", "QUALIFIED"] }, nextFollowUpAt: { not: null } },
          { status: "LOST" },
        ],
      } : { status: { in: ["PENDING", "QUALIFIED"] }, nextFollowUpAt: { not: null } }}
      params={{ ...params, due: selected.value, status: undefined }}
      orderBy={[{ nextFollowUpAt: "asc" }, { id: "asc" }]}
      showStatusFilter={false}
      followUpFilters={embedded && user.role === "CAC" ? undefined : tabs}
      followUpPeriods={periods}
      emptyTitle="No matching follow-ups"
      emptyDescription="Try another date group or clear the filters."
    />
  );
}
