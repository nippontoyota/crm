import Link from "next/link";
import { redirect } from "next/navigation";
import { Download, Plus, Upload } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { PageHeader } from "@/components/page-header";
import { AgentStats } from "./agent-stats";
import { LeadsView, type LeadsSearchParams } from "./leads-view";

export default async function AllLeadsPage({ searchParams }: { searchParams: Promise<LeadsSearchParams> }) {
  const user = await requireUser();
  const params = await searchParams;

  // CAC and Sales Officers work from their dashboard, which has its own All Leads section.
  if (user.role === "CAC" || user.role === "SALES_OFFICER") {
    const qs = new URLSearchParams({ ...(params as Record<string, string>), view: "all" });
    redirect(`/dashboard?${qs}`);
  }

  const title = user.role === "ADMIN" ? "All Leads" : "My Leads";
  const description = {
    ADMIN: "Every lead in the system. Select leads to assign or reassign them to CAC.",
    MARKETING_AGENT: "Leads you have added. They are shared with the CAC team automatically.",
  }[user.role];

  return (
    <div>
      <PageHeader
        crumb="Leads"
        title={title}
        description={description}
        actions={
          <>
            {user.role === "ADMIN" && (
              <>
                <a href="/api/leads/template" download className="btn-secondary"><Download size={16} /> Download sample Excel</a>
                <Link href="/leads/upload" className="btn-secondary"><Upload size={16} /> Upload Excel</Link>
              </>
            )}
            <Link href="/leads/new" className="btn-primary"><Plus size={16} /> Add lead</Link>
          </>
        }
      />
      {user.role === "MARKETING_AGENT" && <AgentStats userId={user.id} />}
      <LeadsView
        user={user}
        path="/leads"
        baseWhere={{}}
        params={params}
        orderBy={[{ id: "desc" }]}
        emptyTitle="No leads found"
        emptyDescription={params.q || params.status ? "Try changing the filters." : undefined}
      />
    </div>
  );
}
