import { requireRole } from "@/lib/auth";
import { PageHeader } from "@/components/page-header";
import type { LeadsSearchParams } from "../leads-view";
import { FollowUps } from "./follow-ups";

export default async function FollowUpsPage({ searchParams }: { searchParams: Promise<LeadsSearchParams> }) {
  const user = await requireRole("CAC", "ADMIN", "SUB_ADMIN");
  return (
    <div>
      <PageHeader crumb="Leads" title="Follow-ups" description="Review follow-ups by lead status and date." />
      <FollowUps user={user} params={await searchParams} />
    </div>
  );
}
