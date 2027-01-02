import type { Role } from "@prisma/client";

export const ROLE_LABELS: Record<Role, string> = {
  ADMIN: "Admin",
  SUB_ADMIN: "Sub Admin",
  CAC: "CAC",
  SALES_OFFICER: "Sales Officer",
  MARKETING_AGENT: "Marketing Agent",
  MARKETING_BRANCH_HEAD: "Marketing Branch Head",
  TEAM_LEADER: "Team Leader",
  SALES_MANAGER: "Sales Manager",
  VP_SALES: "VP Sales",
  CLUSTER_HEAD: "Cluster Head",
  USED_CARS: "Used Cars",
};

/** Roles an admin is allowed to create from the Users screen. */
export const CREATABLE_ROLES = ["SUB_ADMIN", "CAC", "SALES_OFFICER", "TEAM_LEADER", "SALES_MANAGER", "CLUSTER_HEAD", "VP_SALES", "MARKETING_AGENT", "MARKETING_BRANCH_HEAD", "USED_CARS"] as const;

export const ROLE_BADGE: Record<Role, string> = {
  ADMIN: "bg-brand-50 text-brand-700 ring-brand-200",
  SUB_ADMIN: "bg-brand-50/70 text-brand-700 ring-brand-200",
  CAC: "bg-sky-50 text-sky-700 ring-sky-200",
  SALES_OFFICER: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  MARKETING_AGENT: "bg-violet-50 text-violet-700 ring-violet-200",
  MARKETING_BRANCH_HEAD: "bg-fuchsia-50 text-fuchsia-700 ring-fuchsia-200",
  TEAM_LEADER: "bg-amber-50 text-amber-700 ring-amber-200",
  SALES_MANAGER: "bg-slate-100 text-slate-700 ring-slate-300",
  VP_SALES: "bg-indigo-50 text-indigo-700 ring-indigo-200",
  CLUSTER_HEAD: "bg-purple-50 text-purple-700 ring-purple-200",
  USED_CARS: "bg-orange-50 text-orange-700 ring-orange-200",
};

/** Roles that belong to a branch's sales/marketing team. */
export const BRANCH_ROLES = ["SALES_OFFICER", "TEAM_LEADER", "SALES_MANAGER", "MARKETING_AGENT", "MARKETING_BRANCH_HEAD"] as const;

/**
 * Sub Admin is a restricted admin: all leads, follow-ups, assigning and adding leads,
 * but no users/settings/users and no i-CROP bulk upload. Everywhere we grant ADMIN
 * access to lead-management surfaces, we also grant SUB_ADMIN.
 */
export const LEAD_ADMIN_ROLES = ["ADMIN", "SUB_ADMIN"] as const;
export function isLeadAdmin(role: Role): boolean {
  return role === "ADMIN" || role === "SUB_ADMIN";
}
