import { cacFollowUps } from "@/lib/follow-up-tabs";
import { countLeads } from "@/lib/lead-counts";
import { pageSlices, salesOfficerGroups, teamLeadGroups } from "@/lib/team-lead-order";
import { redirect } from "next/navigation";
import type { LeadStatus, Prisma, SoStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { dateRangeFrom, dateRangeWhere, formatDate, startOfTodayIST, startOfTomorrowIST } from "@/lib/dates";
import {
  SO_STATUS_BADGE, SO_STATUS_LABELS, STATUS_BADGE, STATUS_LABELS, leadNo,
} from "@/lib/lead-options";
import { getActiveCacs } from "@/lib/lead-form-options";
import { leadScope } from "@/lib/leads";
import type { LeadRowData } from "./leads-table";
import { LEAD_SOURCES, LEGACY_TELE_IN_SUB_SOURCES, TELE_IN_SUB_SOURCES, leadSourceLabel } from "@/lib/lead-options";

import { LeadsPanel } from "./leads-panel";
import { PAGE_SIZE, listUrl } from "@/lib/lead-list";

export type LeadsSearchParams = {
  q?: string; status?: string; source?: string; cac?: string; category?: string; page?: string; due?: string;
  /** Which list the CAC dashboard is showing. */
  view?: string; period?: string;
  /** From/To days, for lists with a date filter (see dateRangeFrom). */
  from?: string; to?: string;
  /** Team Leader: leads CAC handed to me that I haven't passed to a Sales Officer yet. */
  toAssign?: string;
  /** Test drive given — "yes" or "no". */
  td?: string;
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
  followUpFilters?: { label: string; value: string; filter: Prisma.LeadWhereInput }[];
  followUpPeriods?: { label: string; value: string; filter: Prisma.LeadWhereInput }[];
  tabs?: { label: string; value: string; count: number }[];
  /** Adds a From/To filter on this date, month to date by default. */
  dateFilter?: DateFilter;
  emptyTitle: string;
  emptyDescription?: string;
  /** Render without the outer card margin (when embedded under other content). */
  className?: string;
};

/** Filterable, paginated list of leads, limited to what the user may see. */
export async function LeadsView({ user, path, baseWhere, params, orderBy, showStatusFilter = true, tabs, followUpFilters, followUpPeriods, dateFilter, emptyTitle, emptyDescription, className = "mt-6" }: Props) {
  const isAdmin = user.role === "ADMIN" || user.role === "SUB_ADMIN";
  // Sales Officers (and their Team Leaders / Sales Managers) see the sales stage (Fresh / Follow-up / Lost / Booked / Retailed) and follow-up dates.
  const isSo = ["SALES_OFFICER", "TEAM_LEADER", "SALES_MANAGER"].includes(user.role);
  const isAgent = user.role === "MARKETING_AGENT";
  const statusLabels: Record<string, string> = isSo ? SO_STATUS_LABELS : STATUS_LABELS;
  const page = /^[1-9]\d{0,7}$/.test(params.page ?? "") ? Number(params.page) : 1;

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
  if (params.status === "USED_CAR") and.push({ isUsedCar: true });
  else if (params.status && params.status in statusLabels)
    and.push(isSo ? { soStatus: params.status as SoStatus } : { status: params.status as LeadStatus });
  const range = dateFilter && dateRangeFrom(params);
  if (dateFilter && range) and.push({ [dateFilter.field]: dateRangeWhere(range) });
  if (params.toAssign && user.role === "TEAM_LEADER")
    and.push({ teamLeaderId: user.id, salesOfficerId: null });
  if (params.source === "Tele-in") {
    const legacyTeleInSources = LEAD_SOURCES.filter(source => LEGACY_TELE_IN_SUB_SOURCES[source.toLocaleLowerCase("en-US")]);
    and.push({ OR: [
      { source: "Tele-in" },
      { source: { in: legacyTeleInSources } },
      { additionalSources: { hasSome: TELE_IN_SUB_SOURCES.map(subSource => `Tele-in · ${subSource}`) } },
    ] });
  } else if (params.source?.startsWith("subsource:")) {
    const subSource = params.source.slice("subsource:".length);
    const legacySources = LEAD_SOURCES.filter(source => LEGACY_TELE_IN_SUB_SOURCES[source.toLocaleLowerCase("en-US")] === subSource);
    and.push({ OR: [
      { leadSubSource: subSource },
      { additionalSources: { has: `Tele-in · ${subSource}` } },
      ...(legacySources.length ? [{ source: { in: legacySources } }] : []),
    ] });
  } else if (params.source) and.push({ OR: [{ source: params.source }, { additionalSources: { has: params.source } }] });
  if (params.category) and.push({ leadCategory: params.category });
  if (params.td === "yes") and.push({ testDriveDone: true });
  else if (params.td === "no") and.push({ testDriveDone: false });
  if (isAdmin && params.cac) and.push(params.cac === "none" ? { cacId: null } : { cacId: params.cac });

  // Keep free-text searches (including phone numbers) out of the shared cache.
  const count = (filter: Prisma.LeadWhereInput) => params.q
    ? prisma.lead.count({ where: filter })
    : countLeads(filter);

  const selectedPeriods = followUpPeriods?.filter(({ value }) => (params.period ?? "").split(",").includes(value)) ?? [];
  if (selectedPeriods.length) and.push({ OR: selectedPeriods.map(period => period.filter) });

  // Count each date group within the same search and access scope, before selecting a tab.
  const tabCounts = followUpFilters?.map(({ label, value, filter }) => {
    const scoped = { AND: [...and, filter] };
    return count(scoped).then(count => ({ label, value, count }));
  });
  const selected = followUpFilters?.findIndex(tab => tab.value === params.due) ?? -1;
  if (followUpFilters && selected >= 0) and.push(followUpFilters[selected].filter);

  const showFlags = ["CAC", "SALES_MANAGER"].includes(user.role);
  const offset = (page - 1) * PAGE_SIZE;
  const todayStart = startOfTodayIST();
  const structuredFollowUps = user.role === "CAC" && path === "/dashboard" && params.view === "followups"
    ? cacFollowUps(params.due, params.period) : null;
  const scopedCount = (filter: Prisma.LeadWhereInput) => count({ AND: [where, filter] });
  const totals = structuredFollowUps && {
    qualified: scopedCount(structuredFollowUps.filters.qualified),
    pending: scopedCount(structuredFollowUps.filters.pending),
    overdue: scopedCount(structuredFollowUps.filters.overdue),
    upcoming: scopedCount(structuredFollowUps.filters.upcoming),
  };
  const priority = structuredFollowUps ? structuredFollowUps.keys.map(key => ({ filter: structuredFollowUps.filters[key], order: orderBy }))
    : user.role === "TEAM_LEADER" && path === "/leads"
    ? teamLeadGroups(todayStart)
    : user.role === "SALES_OFFICER" && params.view === "all"
      ? salesOfficerGroups()
      : null;
  const groups = priority?.map(({ filter, order }) => ({ where: { AND: [where, filter] }, order }));
  const counts = structuredFollowUps && totals ? Promise.all(structuredFollowUps.keys.map(key => totals[key])) : groups && Promise.all(groups.map(group => count(group.where)));
  const fetchRows = (filter: Prisma.LeadWhereInput, skip: number, take: number, sort = orderBy) =>
    prisma.lead.findMany({
      where: filter,
      orderBy: sort,
      skip,
      take,
      select: {
        id: true, name: true, phone: true, source: true, leadSubSource: true, additionalSources: true, status: true, soStatus: true,
        testDriveDone: true, icropFilledAt: true, leadCategory: true, duplicateOfId: true,
        pendingReason: true, lostReason: true, soReason: true, soDetail: true, dnNumber: true,
        createdAt: true, soAssignedAt: true, bookedAt: true, retailedAt: true,
        nextFollowUpAt: true, soNextFollowUpAt: true,
        cac: { select: { name: true } },
        salesOfficer: { select: { name: true } },
        model: { select: { name: true } },
        _count: showFlags && { select: { flags: { where: { closedAt: null, ...(user.role === "CAC" ? { openedById: user.id } : {}) } } } },
      },
    });

  async function fetchPage() {
    if (groups && counts) {
      const slices = pageSlices(await counts, offset, PAGE_SIZE);
      const parts = await Promise.all(slices.map(({ index, skip, take }) =>
        fetchRows(groups[index].where, skip, take, groups[index].order)));
      return parts.flat();
    }
    if (!isAdmin || path !== "/leads" || params.cac) return fetchRows(where, offset, PAGE_SIZE);

    // Page across both groups while keeping newest-first order within each.
    const unassigned = { ...where, cacId: null };
    const first = await fetchRows(unassigned, offset, PAGE_SIZE);
    if (first.length === PAGE_SIZE) return first;

    const assignedOffset = offset && !first.length
      ? Math.max(0, offset - await count(unassigned))
      : 0;
    const rest = await fetchRows({ ...where, cacId: { not: null } }, assignedOffset, PAGE_SIZE - first.length);
    return first.concat(rest);
  }

  const [total, leads, cacs, visibleTabs, followCounts, dbSources] = await Promise.all([
    counts ? counts.then(values => values.reduce((sum, count) => sum + count, 0)) :
    tabCounts && selected >= 0 ? tabCounts[selected].then(tab => tab.count) : count(where),
    fetchPage(),
    isAdmin ? getActiveCacs() : Promise.resolve([]),
    tabCounts ? Promise.all(tabCounts) : tabs,
    totals && Promise.all([totals.qualified, totals.pending, totals.overdue, totals.upcoming]),
    // Sources configured by Admin under Settings → Sources. Drives the "All sources" filter.
    prisma.source.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true, subSources: { where: { isActive: true }, orderBy: { name: "asc" }, select: { name: true } } },
    }),
  ]);

  const today = todayStart.getTime();
  const tomorrow = startOfTomorrowIST().getTime();
  const freshSales = user.role === "SALES_OFFICER" && params.view === "fresh";
  const rows: LeadRowData[] = leads.map((l) => {
    const followUpAt = isSo ? (l.soStatus === "LOST" || l.soStatus === "BOOKING_CANCELLED" ? null : l.soNextFollowUpAt) : l.nextFollowUpAt;
    const due = followUpAt?.getTime();
    const soStatus = l.soStatus ?? "FRESH";
    const date = freshSales ? l.soAssignedAt : dateFilter ? l[dateFilter.field] : l.createdAt;
    return {
      id: l.id,
      no: leadNo(l.id),
      name: l.name,
      phone: l.phone,
      source: leadSourceLabel(l.source, l.leadSubSource, l.additionalSources),
      statusLabel: isSo ? SO_STATUS_LABELS[soStatus] : STATUS_LABELS[l.status],
      statusBadge: isSo ? SO_STATUS_BADGE[soStatus] : STATUS_BADGE[l.status],
      testDriveDone: l.testDriveDone,
      icropComplete: user.role === "SALES_OFFICER" && !!l.icropFilledAt,
      category: l.leadCategory,
      model: l.model?.name ?? null,
      cac: l.cac?.name ?? null,
      salesOfficer: l.salesOfficer?.name ?? null,
      reason: isSo
        ? soStatus === "BOOKED" ? "Booked" : soStatus === "RETAILED" ? `DN ${l.dnNumber}` : l.soReason
        : l.status === "PENDING" ? l.pendingReason : l.status === "LOST" ? l.lostReason : null,
      nextFollowUp: followUpAt ? formatDate(followUpAt) : null,
      overdue: due !== undefined && due < today,
      dueToday: due !== undefined && due >= today && due < tomorrow,
      date: date ? formatDate(date) : "—",
      duplicate: l.duplicateOfId !== null,
      flagged: showFlags && l._count.flags > 0,
    };
  });

  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  if (page > pages) redirect(listUrl(path, params, { page: pages > 1 ? String(pages) : undefined }));
  return (
    <LeadsPanel cacCounts={followCounts ? {
      qualified: followCounts[0], pending: followCounts[1], overdue: followCounts[2], upcoming: followCounts[3],
    } : undefined}
      params={structuredFollowUps ? { ...params, due: structuredFollowUps.tab, period: structuredFollowUps.mode } : params}
      {...{ path, rows, total, page, statusLabels, showStatusFilter, range,
      dateLabel: freshSales ? "Assigned on" : dateFilter?.label, isAdmin, isAgent, cacs, emptyTitle, emptyDescription, className, visibleTabs,
      showTestDriveFilter: isSo && path === "/leads" && params.view !== "fresh",
      followUpPeriods: followUpPeriods?.map(({ value, label }) => ({ value, label })),
      dbSources: dbSources.map(s => ({ name: s.name, subSources: s.subSources.map(ss => ss.name) })) }} />
  );
}
