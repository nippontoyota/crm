import Link from "next/link";
import { Plus, Upload } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { PageHeader } from "@/components/page-header";
import { LeadsView, type LeadsSearchParams } from "./leads-view";

export default async function AllLeadsPage({ searchParams }: { searchParams: Promise<LeadsSearchParams> }) {
  const user = await requireUser();
  const params = await searchParams;

  const title = user.role === "ADMIN" || user.role === "CAC" ? "All Leads" : "My Leads";
  const description = {
    ADMIN: "Every lead in the system. Select leads to assign or reassign them to CAC.",
    CAC: "All leads assigned to you.",
    SALES_OFFICER: "Qualified leads handed over to you.",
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
              <Link href="/leads/upload" className="btn-secondary"><Upload size={16} /> Upload Excel</Link>
            )}
            {user.role !== "SALES_OFFICER" && (
              <Link href="/leads/new" className="btn-primary"><Plus size={16} /> Add lead</Link>
            )}
          </>
        }
      />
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
