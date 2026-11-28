import { requireRole } from "@/lib/auth";
import { PageHeader } from "@/components/page-header";
import { LeadsView, type LeadsSearchParams } from "../leads-view";

export default async function FreshLeadsPage({ searchParams }: { searchParams: Promise<LeadsSearchParams> }) {
  const user = await requireRole("CAC", "ADMIN");
  const params = await searchParams;
  return (
    <div>
      <PageHeader
        crumb="Leads"
        title="Fresh Leads"
        description={user.role === "CAC" ? "New leads assigned to you that haven't been called yet. Oldest first." : "Leads that no CAC has acted on yet. Oldest first."}
      />
      <LeadsView
        user={user}
        path="/leads/fresh"
        baseWhere={{ status: "FRESH" }}
        params={params}
        orderBy={[{ assignedAt: "asc" }, { id: "asc" }]}
        showStatusFilter={false}
        emptyTitle="No fresh leads"
        emptyDescription="New leads will appear here as soon as they are assigned."
      />
    </div>
  );
}
