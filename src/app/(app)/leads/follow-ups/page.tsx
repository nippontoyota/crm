import { requireRole } from "@/lib/auth";
import { PageHeader } from "@/components/page-header";
import type { LeadsSearchParams } from "../leads-view";
import { FollowUps } from "./follow-ups";

export default async function FollowUpsPage({ searchParams }: { searchParams: Promise<LeadsSearchParams> }) {
  const user = await requireRole("CAC", "ADMIN");
  return (
    <div>
      <PageHeader crumb="Leads" title="Follow-ups" description="Overdue leads first, then today’s follow-ups and upcoming dates." />
      <FollowUps user={user} params={await searchParams} />
    </div>
  );
}
