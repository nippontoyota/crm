import type { Prisma } from "@prisma/client";
import type { Counts } from "./lead-counts";
import type { LeadsSearchParams } from "@/app/(app)/leads/leads-view";
import type { LeadRowData } from "@/app/(app)/leads/leads-table";
import { DATE_FILTERS, VIEWS } from "./so-views";
import { dateRangeFrom, formatDate, fromDateInput, toDateInput } from "./dates";
import { SO_STATUS_BADGE, SO_STATUS_LABELS, leadNo, leadSourceLabel } from "./lead-options";
import { PAGE_SIZE } from "./lead-list";

export const LOCAL_LIMIT = 50;
export const salesListSelect = {
  id: true, name: true, phone: true, source: true, leadSubSource: true, additionalSources: true, leadCategory: true, model: { select: { name: true } },
  soStatus: true, soAssignedAt: true, soLastActionAt: true, soNextFollowUpAt: true, soReason: true,
  testDriveDone: true, icropFilledAt: true, bookedAt: true, retailedAt: true, createdAt: true,
  dnNumber: true, duplicateOfId: true,
} satisfies Prisma.LeadSelect;
export type SalesLead = Prisma.LeadGetPayload<{ select: typeof salesListSelect }>;

function priority(l: SalesLead) {
  if (!l.soStatus || l.soStatus === "FRESH") return 0;
  if (l.icropFilledAt) return 3;
  if (l.testDriveDone) return 2;
  return 1;
}

export function filterSales(leads: SalesLead[], name: string, day: string, input: LeadsSearchParams) {
  const view = VIEWS.find(v => v !== "add" && v === input.view) ?? "fresh";
  const today = +fromDateInput(day);
  const tomorrow = today + 86400000;
  const month = +fromDateInput(day.slice(0, 8) + "01");
  const mtd = { from: day.slice(0, 8) + "01", to: day };
  const dateFilter = view === "all" || view === "booked" || view === "retailed" ? DATE_FILTERS[view] : undefined;
  const range = dateFilter ? (input.from === undefined && input.to === undefined ? mtd : dateRangeFrom(input)) : undefined;
  function matchesDate(l: SalesLead, section: keyof typeof DATE_FILTERS) {
    const { from, to } = section === view && range ? range : mtd;
    if (!from && !to) return true;
    const date = l[DATE_FILTERS[section].field];
    if (!date) return false;
    const value = toDateInput(date);
    return (!from || value >= from) && (!to || value <= to);
  }
  const count = (fn: (l: SalesLead) => boolean) => leads.filter(fn).length;
  const due = (l: SalesLead) => l.soStatus === "FOLLOW_UP" && l.soNextFollowUpAt ? +l.soNextFollowUpAt : Infinity;
  const counts: Counts = {
    total: leads.length, fresh: count(l => l.soStatus === "FRESH"),
    followUp: count(l => l.soStatus === "FOLLOW_UP"),
    dueToday: count(l => due(l) >= today && due(l) < tomorrow), overdue: count(l => due(l) < today),
    booked: count(l => l.soStatus === "BOOKED"), bookedMonth: count(l => !!l.bookedAt && +l.bookedAt >= month),
    retailed: count(l => l.soStatus === "RETAILED"), retailedMonth: count(l => !!l.retailedAt && +l.retailedAt >= month),
    lost: count(l => l.soStatus === "LOST" || l.soStatus === "BOOKING_CANCELLED"), allInRange: count(l => matchesDate(l, "all")),
    bookedInRange: count(l => l.soStatus === "BOOKED" && matchesDate(l, "booked")),
    retailedInRange: count(l => l.soStatus === "RETAILED" && matchesDate(l, "retailed")),
  };
  const q = input.q?.trim().toLowerCase();
  const digits = q?.replace(/\D/g, "") ?? "";
  const id = q && /^l-?\d+$/.test(q) ? Number(digits) : null;
  const results = leads.filter(l => {
    if (q && !l.name.toLowerCase().includes(q) && !(digits.length >= 4 && l.phone.includes(digits)) && l.id !== id) return false;
    const additionalSources = l.additionalSources ?? [];
    if (input.source && input.source !== l.source && !additionalSources.includes(input.source) && !(input.source === "Tele-in" && additionalSources.some(source => source.startsWith("Tele-in · ")))) return false;
    if (input.category && input.category !== l.leadCategory) return false;
    if (input.status && Object.hasOwn(SO_STATUS_LABELS, input.status) && input.status !== l.soStatus) return false;
    switch (view) {
      case "all": return matchesDate(l, view);
      case "fresh": return l.soStatus === "FRESH";
      case "booked": return l.soStatus === "BOOKED" && matchesDate(l, view);
      case "retailed": return l.soStatus === "RETAILED" && matchesDate(l, view);
      case "lost": return l.soStatus === "LOST" || l.soStatus === "BOOKING_CANCELLED";
      case "followups": return input.due === "overdue" ? due(l) < today : due(l) < tomorrow && (input.due !== "today" || due(l) >= today);
    }
  });
  results.sort((a,b) => {
    if (view === "followups") return due(a) - due(b) || a.id - b.id;
    if (view === "all" || view === "fresh") {
      return priority(a) - priority(b)
        || (b.soAssignedAt?.getTime() ?? -Infinity) - (a.soAssignedAt?.getTime() ?? -Infinity)
        || b.id - a.id;
    }
    const key = view === "booked" ? "bookedAt" : view === "retailed" ? "retailedAt" : "soLastActionAt";
    return (b[key]?.getTime() ?? 0) - (a[key]?.getTime() ?? 0) || b.id - a.id;
  });
  const page = Math.max(1, Math.min(Math.ceil(results.length / PAGE_SIZE), Math.trunc(Number(input.page)) || 1));
  const rows = results.slice((page-1)*PAGE_SIZE, page*PAGE_SIZE).map((l): LeadRowData => {
    const status = l.soStatus ?? "FRESH";
    const follow = status === "LOST" || status === "BOOKING_CANCELLED" ? null : l.soNextFollowUpAt;
    const date = view === "fresh" ? l.soAssignedAt : dateFilter ? l[dateFilter.field] : l.createdAt;
    return {
      id: l.id, no: leadNo(l.id), name: l.name, phone: l.phone, source: leadSourceLabel(l.source, l.leadSubSource, l.additionalSources ?? []),
      statusLabel: SO_STATUS_LABELS[status], statusBadge: SO_STATUS_BADGE[status],
      testDriveDone: l.testDriveDone, icropComplete: !!l.icropFilledAt, category: l.leadCategory,
      model: l.model?.name ?? null, cac: null, salesOfficer: name,
      reason: status === "BOOKED" ? "Booked" : status === "RETAILED" ? `DN ${l.dnNumber}` : l.soReason,
      nextFollowUp: follow ? formatDate(follow) : null, overdue: !!follow && +follow < today,
      dueToday: !!follow && +follow >= today && +follow < tomorrow, date: date ? formatDate(date) : "—",
      duplicate: l.duplicateOfId !== null, flagged: false,
    };
  });
  return { view, rows, total: results.length, page, counts, range, dateFilter };
}
