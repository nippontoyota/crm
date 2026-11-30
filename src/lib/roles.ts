import type { Role } from "@prisma/client";

export const ROLE_LABELS: Record<Role, string> = {
  ADMIN: "Admin",
  CAC: "CAC",
  SALES_OFFICER: "Sales Officer",
  MARKETING_AGENT: "Marketing Agent",
};

/** Roles an admin is allowed to create from the Users screen. */
export const CREATABLE_ROLES = ["CAC", "SALES_OFFICER", "MARKETING_AGENT"] as const;

export const ROLE_BADGE: Record<Role, string> = {
  ADMIN: "bg-brand-50 text-brand-700 ring-brand-200",
  CAC: "bg-sky-50 text-sky-700 ring-sky-200",
  SALES_OFFICER: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  MARKETING_AGENT: "bg-violet-50 text-violet-700 ring-violet-200",
};
