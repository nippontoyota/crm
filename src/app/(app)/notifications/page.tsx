import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { Bell } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { formatDateTime } from "@/lib/dates";
import { leadNo, leadSourceLabel } from "@/lib/lead-options";
import { markLeadNotification } from "../dashboard/actions";
import { PushEnable } from "@/components/push-enable";

const notificationSelect = {
  id: true,
  type: true,
  createdAt: true,
  message: true,
  enquiryDetail: true,
  enquiryPhone: true,
  lead: { select: { id: true, name: true, phone: true, source: true, leadSubSource: true, additionalSources: true } },
  matchedLead: { select: { id: true, name: true, phone: true, source: true, leadSubSource: true, additionalSources: true } },
} satisfies Prisma.LeadNotificationSelect;
type NotificationItem = Prisma.LeadNotificationGetPayload<{ select: typeof notificationSelect }>;

export default async function NotificationsPage() {
  const user = await requireRole("CAC", "SALES_OFFICER", "TEAM_LEADER");
  const rows = await prisma.leadNotification.findMany({
    where: { recipientId: user.id },
    orderBy: { createdAt: "desc" },
    select: notificationSelect,
  });

  return (
    <div className="mx-auto max-w-4xl">
      <div className="mb-5 flex items-center gap-3">
        <span className="grid h-10 w-10 place-items-center rounded-lg bg-brand-50 text-brand-700"><Bell size={19} /></span>
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Notifications</h1>
          <p className="text-sm text-slate-500">New leads assigned to you and repeat enquiries</p>
        </div>
      </div>
      <PushEnable />
      <NotificationList rows={rows} />
    </div>
  );
}

function NotificationList({ rows }: { rows: NotificationItem[] }) {
  if (!rows.length) return <div className="card px-4 py-10 text-center text-sm text-slate-500">No notifications.</div>;
  return (
    <section aria-label="Lead notifications" className="space-y-3">
      {rows.map(notification => {
        const isAssignment = notification.type === "TL_ASSIGNMENT" && notification.lead;
        return (
          <article key={notification.id} className="card p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-slate-900">
                  {isAssignment ? "New lead assigned — pick a Sales Officer" : notification.message || "A customer has made another enquiry"}
                </p>
                <p className="mt-1 text-xs text-slate-500">{formatDateTime(notification.createdAt)}</p>
              </div>
              <form action={markLeadNotification.bind(null, notification.id)}>
                <button type="submit" className="btn-secondary">Mark</button>
              </form>
            </div>
            {isAssignment ? (
              <div className="mt-4">
                <LeadDetails title="New lead" lead={notification.lead!} />
              </div>
            ) : (
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <LeadDetails title="Existing lead" lead={notification.matchedLead} />
                {notification.lead ? <LeadDetails title="Repeat enquiry" lead={notification.lead} /> : (
                  <div className="rounded-md border border-slate-200 p-3">
                    <p className="text-xs font-medium text-slate-500">Repeat enquiry (not created)</p>
                    <p className="mt-1 font-medium text-slate-800">{notification.enquiryDetail || "Enquiry blocked by a duplicate rule"}</p>
                    {notification.enquiryPhone && <p className="mt-1 text-sm text-slate-600">{notification.enquiryPhone}</p>}
                  </div>
                )}
              </div>
            )}
          </article>
        );
      })}
    </section>
  );
}

function LeadDetails({ title, lead }: { title: string; lead: NonNullable<NotificationItem["lead"]> }) {
  return (
    <div className="rounded-md bg-slate-50 p-3">
      <p className="text-xs font-medium text-slate-500">{title}</p>
      <Link href={`/leads/${lead.id}`} className="mt-1 inline-block font-medium text-brand-700 hover:underline">
        {leadNo(lead.id)} · {lead.name}
      </Link>
      <p className="mt-1 text-sm text-slate-600">{lead.phone}</p>
      <p className="mt-1 text-sm text-slate-600">{leadSourceLabel(lead.source, lead.leadSubSource, lead.additionalSources)}</p>
    </div>
  );
}
