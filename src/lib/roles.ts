import type { Role } from "@prisma/client";

export const ROLE_LABELS: Record<Role, string> = {
  ADMIN: "Admin",
  CAC: "CAC",
  SALES_OFFICER: "Sales Officer",
  MARKETING_AGENT: "Marketing Agent",
  TEAM_LEADER: "Team Leader",
  SALES_MANAGER: "Sales Manager",
  USED_CARS: "Used Cars",
};

/** Roles an admin is allowed to create from the Users screen. */
export const CREATABLE_ROLES = ["CAC", "SALES_OFFICER", "TEAM_LEADER", "SALES_MANAGER", "MARKETING_AGENT", "USED_CARS"] as const;

export const ROLE_BADGE: Record<Role, string> = {
  ADMIN: "bg-brand-50 text-brand-700 ring-brand-200",
  CAC: "bg-sky-50 text-sky-700 ring-sky-200",
  SALES_OFFICER: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  MARKETING_AGENT: "bg-violet-50 text-violet-700 ring-violet-200",
  TEAM_LEADER: "bg-amber-50 text-amber-700 ring-amber-200",
  SALES_MANAGER: "bg-slate-100 text-slate-700 ring-slate-300",
  USED_CARS: "bg-orange-50 text-orange-700 ring-orange-200",
};

/** Roles that belong to a branch's sales team. */
export const BRANCH_ROLES = ["SALES_OFFICER", "TEAM_LEADER", "SALES_MANAGER", "MARKETING_AGENT"] as const;
