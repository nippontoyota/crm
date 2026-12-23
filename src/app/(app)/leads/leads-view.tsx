import Link from "next/link";
import type { LeadStatus, Prisma, SoStatus } from "@prisma/client";
import { Search } from "lucide-react";
import { prisma } from "@/lib/db";
import { dateRangeFrom, dateRangeWhere, formatDate, startOfTodayIST, startOfTomorrowIST } from "@/lib/dates";
import {
  LEAD_CATEGORIES, LEAD_SOURCES, SO_STATUS_BADGE, SO_STATUS_LABELS, STATUS_BADGE, STATUS_LABELS, leadNo,
} from "@/lib/lead-options";
import { getActiveCacs } from "@/lib/lead-form-options";
import { leadScope } from "@/lib/leads";
import { LeadsTable, type LeadRowData } from "./leads-table";

const PAGE_SIZE = 50;

export type LeadsSearchParams = {
  q?: string; status?: string; source?: string; cac?: string; category?: string; page?: string; due?: string;
  /** Which list the CAC dashboard is showing. */
  view?: string;
  /** From/To days, for lists with a date filter (see dateRangeFrom). */
  from?: string; to?: string;
  /** Team Leader: leads CAC handed to me that I haven't passed to a Sales Officer yet. */
  toAssign?: string;
};

/** The lead date a list is filtered on, and what to call it. */
export type DateFilter = { field: "soAssignedAt" | "bookedAt" | "retailedAt"; label: string };

type Props = {
  user: { id: string; role: string };
  path: string;
  baseWhere: Prisma.LeadWhereInput;
  params: LeadsSearchParams;
  orderBy: Prisma.LeadOrderByWithRelationInput[];
  showStatusFilter?: boolean;
  tabs?: { label: string; value: string; count: number }[];
  /** Adds a From/To filter on this date, month to date by default. */
  dateFilter?: DateFilter;
  emptyTitle: string;
  emptyDescription?: string;
  /** Render without the outer card margin (when embedded under other content). */
  className?: string;
};

/** Filterable, paginated list of leads, limited to what the user may see. */
export async function LeadsView({ user, path, baseWhere, params, orderBy, showStatusFilter = true, tabs, dateFilter, emptyTitle, emptyDescription, className = "mt-6" }: Props) {
  const isAdmin = user.role === "ADMIN";
  // Sales Officers (and their Team Leaders / Sales Managers) see the sales stage (Fresh / Follow-up / Lost / Booked / Retailed) and follow-up dates.
  const isSo = ["SALES_OFFICER", "TEAM_LEADER", "SALES_MANAGER"].includes(user.role);
  const isAgent = user.role === "MARKETING_AGENT";
  const statusLabels: Record<string, string> = isSo ? SO_STATUS_LABELS : STATUS_LABELS;
  const page = Math.max(1, Number(params.page) || 1);

  const where: Prisma.LeadWhereInput = { AND: [leadScope(user), baseWhere] };
  const and = where.AND as Prisma.LeadWhereInput[];
  if (params.q) {
    const digits = params.q.replace(/\D/g, "");
    const idMatch = /^l-?\d+$/i.test(params.q.trim()) ? Number(params.q.replace(/\D/g, "")) : null;
    and.push({
      OR: [
        { name: { contains: params.q.trim(), mode: "insensitive" } },
        ...(digits.length >= 4 ? [{ phone: { contains: digits } }] : []),
        ...(idMatch ? [{ id: idMatch }] : []),
      ],
    });
  }
  if (params.status && params.status in statusLabels)
    and.push(isSo ? { soStatus: params.status as SoStatus } : { status: params.status as LeadStatus });
  const range = dateFilter && dateRangeFrom(params);
  if (dateFilter && range) and.push({ [dateFilter.field]: dateRangeWhere(range) });
  if (params.toAssign && user.role === "TEAM_LEADER")
    and.push({ teamLeaderId: user.id, salesOfficerId: null });
  if (params.source) and.push({ source: params.source });
  if (params.category) and.push({ leadCategory: params.category });
  if (isAdmin && params.cac) and.push(params.cac === "none" ? { cacId: null } : { cacId: params.cac });

  const [total, leads, cacs] = await Promise.all([
    prisma.lead.count({ where }),
    prisma.lead.findMany({
      where,
      orderBy,
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: { cac: { select: { name: true } }, salesOfficer: { select: { name: true } }, model: { select: { name: true } } },
    }),
    isAdmin ? getActiveCacs() : Promise.resolve([]),
  ]);

  const today = startOfTodayIST().getTime();
  const tomorrow = startOfTomorrowIST().getTime();
  const rows: LeadRowData[] = leads.map((l) => {
    const followUpAt = isSo ? (l.soStatus === "LOST" ? null : l.soNextFollowUpAt) : l.nextFollowUpAt;
    const due = followUpAt?.getTime();
    const soStatus = l.soStatus ?? "FRESH";
    const date = dateFilter ? l[dateFilter.field] : l.createdAt;
    return {
      id: l.id,
      no: leadNo(l.id),
      name: l.name,
      phone: l.phone,
      source: l.source,
      statusLabel: isSo ? SO_STATUS_LABELS[soStatus] : STATUS_LABELS[l.status],
      statusBadge: isSo ? SO_STATUS_BADGE[soStatus] : STATUS_BADGE[l.status],
      testDriveDone: l.testDriveDone,
      category: l.leadCategory,
      model: l.model?.name ?? null,
      cac: l.cac?.name ?? null,
      salesOfficer: l.salesOfficer?.name ?? null,
      reason: isSo
        ? soStatus === "BOOKED" ? `Order ${l.orderId}` : soStatus === "RETAILED" ? `DN ${l.dnNumber}` : l.soReason
        : l.status === "PENDING" ? l.pendingReason : l.status === "LOST" ? l.lostReason : null,
      nextFollowUp: followUpAt ? formatDate(followUpAt) : null,
      overdue: due !== undefined && due < today,
      dueToday: due !== undefined && due >= today && due < tomorrow,
      date: date ? formatDate(date) : "—",
      duplicate: l.duplicateOfId !== null,
    };
  });

  const qs = (patch: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    Object.entries({ ...params, ...patch }).forEach(([k, v]) => {
      // Empty from/to means "all time", so it has to stay in the URL.
      if (v || (v === "" && (k === "from" || k === "to"))) p.set(k, v);
    });
    const s = p.toString();
    return s ? `${path}?${s}` : path;
  };
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className={`card ${className}`}>
      {tabs && (
        <div className="flex gap-1 border-b border-slate-200 px-4 pt-3">
          {tabs.map((t) => {
            const active = (params.due ?? "") === t.value;
            return (
              <Link
                key={t.value}
                href={qs({ due: t.value || undefined, page: undefined })}
                className={`-mb-px border-b-2 px-3 pb-2.5 text-sm font-medium ${active ? "border-brand-600 text-brand-700" : "border-transparent text-slate-500 hover:text-slate-800"}`}
              >
                {t.label}
                <span className={`ml-2 rounded-full px-1.5 py-0.5 text-xs ${active ? "bg-brand-100" : "bg-slate-100"}`}>{t.count}</span>
              </Link>
            );
          })}
        </div>
      )}
      <form className="flex flex-wrap items-center gap-3 border-b border-slate-200 p-4">
        {params.view && <input type="hidden" name="view" value={params.view} />}
        {params.due && <input type="hidden" name="due" value={params.due} />}
        <div className="relative min-w-56 flex-1">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input name="q" defaultValue={params.q} placeholder="Search name, phone or lead no." className="input pl-9" />
        </div>
        {/* Marketing Agents only search; their KPI cards cover the rest. */}
        {!isAgent && showStatusFilter && (
          <select name="status" defaultValue={params.status ?? ""} className="input w-auto">
            <option value="">All statuses</option>
            {Object.entries(statusLabels).map(([v, l]) => (
              <option key={v} value={v}>{l}</option>
            ))}
          </select>
        )}
        {!isAgent && (
          <>
            <select name="source" defaultValue={params.source ?? ""} className="input w-auto">
              <option value="">All sources</option>
              {LEAD_SOURCES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
            <select name="category" defaultValue={params.category ?? ""} className="input w-auto">
              <option value="">Hot / Warm / Cold</option>
              {LEAD_CATEGORIES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </>
        )}
        {range && (
          // Keyed so the inputs follow the URL when a quick link changes the dates.
          <div key={`${range.from}_${range.to}`} className="flex flex-wrap items-center gap-2 text-sm text-slate-500">
            <label className="flex items-center gap-2">
              From <input type="date" name="from" defaultValue={range.from} className="input w-auto" />
            </label>
            <label className="flex items-center gap-2">
              To <input type="date" name="to" defaultValue={range.to} className="input w-auto" />
            </label>
          </div>
        )}
        {isAdmin && (
          <select name="cac" defaultValue={params.cac ?? ""} className="input w-auto">
            <option value="">All CAC</option>
            <option value="none">Unassigned</option>
            {cacs.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        )}
        <button className="btn-secondary">Apply</button>
        {range && (
          <>
            <Link href={qs({ from: undefined, to: undefined, page: undefined })} scroll={false} className="text-sm text-slate-500 hover:text-slate-800">MTD</Link>
            <Link href={qs({ from: "", to: "", page: undefined })} scroll={false} className="text-sm text-slate-500 hover:text-slate-800">All time</Link>
          </>
        )}
        {(params.q || params.status || params.source || params.category || params.cac) && (
          <Link href={qs({ q: undefined, status: undefined, source: undefined, category: undefined, cac: undefined, page: undefined })} className="text-sm text-slate-500 hover:text-slate-800">
            Clear
          </Link>
        )}
      </form>

      <LeadsTable rows={rows} showCac={isAdmin} selectable={isAdmin} cacs={cacs} emptyTitle={emptyTitle} emptyDescription={emptyDescription} dateLabel={dateFilter?.label} />

      <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-xs text-slate-500">
        <span>
          {total === 0 ? "0 leads" : `${(page - 1) * PAGE_SIZE + 1}–${Math.min(page * PAGE_SIZE, total)} of ${total} leads`}
        </span>
        {pages > 1 && (
          <div className="flex gap-2">
            {page > 1 && <Link href={qs({ page: String(page - 1) })} className="btn-secondary px-3 py-1 text-xs">Previous</Link>}
            {page < pages && <Link href={qs({ page: String(page + 1) })} className="btn-secondary px-3 py-1 text-xs">Next</Link>}
          </div>
        )}
      </div>
    </div>
  );
}
