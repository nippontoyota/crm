import type { Prisma, Role } from "@prisma/client";
import { Search } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { ROLE_BADGE, ROLE_LABELS } from "@/lib/roles";
import { formatDate, formatDateTime } from "@/lib/dates";
import { Avatar } from "@/components/avatar";
import { Badge, EmptyState, PageHeader } from "@/components/page-header";
import { AddUserButton, BranchesProvider, RowActions } from "./user-dialogs";

export default async function UsersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; role?: string; status?: string }>;
}) {
  const me = await requireRole("ADMIN");
  const { q = "", role = "", status = "" } = await searchParams;

  const where: Prisma.UserWhereInput = {};
  if (q)
    where.OR = [
      { name: { contains: q, mode: "insensitive" } },
      { email: { contains: q, mode: "insensitive" } },
      { employeeCode: { contains: q, mode: "insensitive" } },
    ];
  if (role in ROLE_LABELS) where.role = role as Role;
  if (status === "active") where.isActive = true;
  if (status === "disabled") where.isActive = false;

  const [users, branches, leaders] = await Promise.all([
    prisma.user.findMany({
      where,
      orderBy: [{ role: "asc" }, { createdAt: "desc" }],
      include: { branch: { select: { name: true } }, teamLeader: { select: { name: true } } },
    }),
    prisma.branch.findMany({ where: { isActive: true }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    prisma.user.findMany({
      where: { role: { in: ["TEAM_LEADER", "SALES_MANAGER"] }, isActive: true, branchId: { not: null } },
      orderBy: { name: "asc" },
      select: { id: true, name: true, role: true, branchId: true },
    }),
  ]);
  const teamLeaders = leaders.filter((l) => l.role === "TEAM_LEADER").map((l) => ({ id: l.id, name: l.name, branchId: l.branchId! }));
  const managers: Record<string, string> = Object.fromEntries(
    leaders.filter((l) => l.role === "SALES_MANAGER").map((l) => [l.branchId!, l.name]),
  );
  const reportsTo = (u: (typeof users)[number]) =>
    u.role === "SALES_OFFICER" ? u.teamLeader?.name ?? <span className="text-amber-600">Not set</span>
    : u.role === "TEAM_LEADER" ? (u.branchId && managers[u.branchId]) ?? <span className="text-amber-600">No Sales Manager</span>
    : "—";

  return (
    <BranchesProvider branches={branches.map((b) => ({ value: b.id, label: b.name }))} teamLeaders={teamLeaders} managers={managers}>
      <PageHeader
        crumb="Admin / Users"
        title="Users"
        description="Create and manage CAC, Sales Officer, Team Leader, Sales Manager and Marketing Agent accounts."
        actions={<AddUserButton />}
      />

      <div className="card mt-6">
        <form className="flex flex-wrap items-center gap-3 border-b border-slate-200 p-4">
          <div className="relative min-w-56 flex-1">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input name="q" defaultValue={q} placeholder="Search name, email or employee code" className="input pl-9" />
          </div>
          <select name="role" defaultValue={role} className="input w-auto">
            <option value="">All roles</option>
            {Object.entries(ROLE_LABELS).map(([v, l]) => (
              <option key={v} value={v}>{l}</option>
            ))}
          </select>
          <select name="status" defaultValue={status} className="input w-auto">
            <option value="">All statuses</option>
            <option value="active">Active</option>
            <option value="disabled">Disabled</option>
          </select>
          <button className="btn-secondary">Apply</button>
        </form>

        <div className="overflow-x-auto">
          <table className="w-full whitespace-nowrap text-sm">
            <thead className="bg-slate-50 text-left text-xs font-medium text-slate-500">
              <tr>
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Branch</th>
                <th className="px-4 py-3">Reports to</th>
                <th className="px-4 py-3">Employee code</th>
                <th className="px-4 py-3">Phone</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Last login</th>
                <th className="px-4 py-3">Created</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => (
                <tr key={u.id} className="hover:bg-slate-50/60">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <Avatar name={u.name} size={36} />
                      <div className="min-w-0">
                        <p className="font-medium text-slate-900">
                          {u.name}
                          {u.id === me.id && <span className="ml-2 text-xs font-normal text-slate-400">(you)</span>}
                        </p>
                        <p className="truncate text-slate-500">{u.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3"><Badge className={ROLE_BADGE[u.role]}>{ROLE_LABELS[u.role]}</Badge></td>
                  <td className="px-4 py-3 text-slate-600">
                    {u.branch?.name ?? (["SALES_OFFICER", "TEAM_LEADER", "SALES_MANAGER"].includes(u.role) ? <span className="text-amber-600">Not set</span> : "—")}
                  </td>
                  <td className="px-4 py-3 text-slate-600">{reportsTo(u)}</td>
                  <td className="px-4 py-3 text-slate-600">{u.employeeCode ?? "—"}</td>
                  <td className="px-4 py-3 text-slate-600">{u.phone ?? "—"}</td>
                  <td className="px-4 py-3">
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium">
                      <span className={`h-2 w-2 rounded-full ${u.isActive ? "bg-emerald-500" : "bg-slate-300"}`} />
                      <span className={u.isActive ? "text-emerald-700" : "text-slate-500"}>{u.isActive ? "Active" : "Disabled"}</span>
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{u.lastLoginAt ? formatDateTime(u.lastLoginAt) : "Never"}</td>
                  <td className="px-4 py-3 text-slate-600">{formatDate(u.createdAt)}</td>
                  <td className="px-4 py-3 text-right">
                    <RowActions
                      user={{
                        id: u.id, name: u.name, email: u.email, phone: u.phone ?? "", employeeCode: u.employeeCode ?? "",
                        role: u.role, isActive: u.isActive, branchId: u.branchId ?? "", teamLeaderId: u.teamLeaderId ?? "",
                        rto: u.rto ?? "",
                        icropId: u.icropId ?? "", icropPassword: u.icropPassword ?? "",
                      }}
                      isSelf={u.id === me.id}
                    />
                  </td>
                </tr>
              ))}
              {users.length === 0 && (
                <tr>
                  <td colSpan={10}>
                    <EmptyState title="No users found" description="Try a different search, or add a new user." />
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="border-t border-slate-200 px-4 py-3 text-xs text-slate-500">
          {users.length} {users.length === 1 ? "user" : "users"}
        </div>
      </div>
    </BranchesProvider>
  );
}
