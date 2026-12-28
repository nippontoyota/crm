import type { Prisma } from "@prisma/client";
import { startOfTodayIST, startOfTomorrowIST } from "./dates";

export function followUpTabs() {
  const today = startOfTodayIST();
  const tomorrow = startOfTomorrowIST();
  const dueToday = { gte: today, lt: tomorrow };
  return [
    { value: "", label: "All follow-ups", filter: {} },
    { value: "overdue", label: "Overdue", filter: { nextFollowUpAt: { lt: today } } },
    { value: "today", label: "Today", filter: { nextFollowUpAt: dueToday } },
    { value: "qualified", label: "Today’s qualified follow-ups", filter: { status: "QUALIFIED", nextFollowUpAt: dueToday } },
    { value: "pending", label: "Today’s pending follow-ups", filter: { status: "PENDING", nextFollowUpAt: dueToday } },
    { value: "upcoming", label: "Upcoming", filter: { nextFollowUpAt: { gte: tomorrow } } },
  ] satisfies { value: string; label: string; filter: Prisma.LeadWhereInput }[];
}

/** Admin follow-up tabs cover every scheduled follow-up date. */
export function adminFollowUpTabs() {
  return [
    { value: "", label: "All", filter: {} },
    { value: "qualified", label: "Qualified", filter: { status: "QUALIFIED" } },
    { value: "pending", label: "Pending", filter: { status: "PENDING" } },
  ] satisfies { value: string; label: string; filter: Prisma.LeadWhereInput }[];
}

export function adminFollowUpPeriods() {
  const today = startOfTodayIST();
  const tomorrow = startOfTomorrowIST();
  const openStatuses: Prisma.LeadWhereInput = { status: { in: ["PENDING", "QUALIFIED"] } };
  return [
    { value: "today", label: "Today", filter: { ...openStatuses, nextFollowUpAt: { gte: today, lt: tomorrow } } },
    { value: "overdue", label: "Overdue", filter: { ...openStatuses, nextFollowUpAt: { lt: today } } },
    { value: "lost", label: "Lost", filter: { status: "LOST" } },
  ] satisfies { value: string; label: string; filter: Prisma.LeadWhereInput }[];
}

export function cacFollowUps(due?: string, period?: string) {
  const today = startOfTodayIST();
  const tomorrow = startOfTomorrowIST();
  const ranges = {
    today: { nextFollowUpAt: { gte: today, lt: tomorrow } },
    overdue: { nextFollowUpAt: { lt: today } },
    upcoming: { nextFollowUpAt: { gte: tomorrow } },
  };
  const tab = due === "pending" ? "pending" : "qualified";
  const status = tab === "pending" ? "PENDING" : "QUALIFIED";
  const requested = period ?? due;
  const mode = requested === "both" || requested === "overdue" || requested === "upcoming" ? requested : undefined;
  const filters = {
    qualified: { status: "QUALIFIED", ...ranges.today },
    pending: { status: "PENDING", ...ranges.today },
    overdue: { status, ...ranges.overdue },
    upcoming: { status, ...ranges.upcoming },
  } satisfies Record<string, Prisma.LeadWhereInput>;
  const keys: (keyof typeof filters)[] = mode === "both" ? ["overdue", "upcoming"]
    : mode ? [mode] : [tab, "overdue"];
  return { tab, mode, filters, keys };
}
