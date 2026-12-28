import type { DateFilter } from "@/app/(app)/leads/leads-view";

export type View = "fresh" | "followups" | "all" | "booked" | "retailed" | "lost" | "add";
export const VIEWS: View[] = ["fresh", "followups", "all", "booked", "retailed", "lost", "add"];

/** Lists with a From/To filter, and the date each one goes by. */
export const DATE_FILTERS = {
  all: { field: "soAssignedAt", label: "Assigned on" },
  booked: { field: "bookedAt", label: "Booked on" },
  retailed: { field: "retailedAt", label: "Retailed on" },
} satisfies Partial<Record<View, DateFilter>>;
