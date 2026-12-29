import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { PageHeader, EmptyState } from "@/components/page-header";
import { BranchButton, BranchToggle, BranchClusterPicker, ClusterButton } from "./branch-client";

export default async function BranchesPage() {
  await requireRole("ADMIN");
  const [branches, clusterRows] = await Promise.all([
    prisma.branch.findMany({
      orderBy: [{ isActive: "desc" }, { cluster: { name: "asc" } }, { name: "asc" }],
      include: {
        cluster: { select: { id: true, name: true } },
        _count: { select: { users: { where: { role: "SALES_OFFICER", isActive: true } }, leads: true } },
      },
    }),
    prisma.cluster.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true, _count: { select: { branches: true } } },
    }),
  ]);
  const clusters = clusterRows.map((c) => ({ id: c.id, name: c.name }));
  const clusterNames = clusters.map((c) => c.name);

  return (
    <div>
      <PageHeader
        crumb="Admin / Settings"
        title="Branches"
        description="Each branch belongs to a cluster. Sales Officers belong to a branch; when a CAC qualifies a lead, they pick a branch and then a Sales Officer from it."
        actions={<BranchButton clusters={clusterNames} />}
      />

      <div className="card mt-6">
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 p-4">
          <div>
            <h2 className="font-semibold">Clusters</h2>
            <p className="text-xs text-slate-500">Groups of branches used for roll-ups and reporting. Rename a cluster to update every branch mapped to it.</p>
          </div>
          <ClusterButton />
        </div>
        {clusters.length === 0 ? (
          <EmptyState title="No clusters yet" description="Add a cluster, then map branches to it below." />
        ) : (
          <div className="flex flex-wrap gap-2 p-4">
            {clusterRows.map((c) => (
              <div key={c.id} className="flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs">
                <span className="font-medium text-slate-700">{c.name}</span>
                <span className="text-slate-500">· {c._count.branches} branch{c._count.branches === 1 ? "" : "es"}</span>
                <ClusterButton cluster={{ id: c.id, name: c.name }} />
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="card mt-6 overflow-x-auto">
        <table className="w-full whitespace-nowrap text-sm">
          <thead className="bg-slate-50 text-left text-xs font-medium uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-3">Branch</th>
              <th className="px-4 py-3">Cluster</th>
              <th className="px-4 py-3">City</th>
              <th className="px-4 py-3">Active Sales Officers</th>
              <th className="px-4 py-3">Leads</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {branches.map((b) => (
              <tr key={b.id} className={b.isActive ? "" : "text-slate-400"}>
                <td className="px-4 py-3 font-medium">{b.name}</td>
                <td className="px-4 py-3">
                  <BranchClusterPicker branchId={b.id} clusterId={b.cluster?.id ?? null} clusters={clusters} />
                </td>
                <td className="px-4 py-3">{b.city ?? "—"}</td>
                <td className="px-4 py-3">{b._count.users}</td>
                <td className="px-4 py-3">{b._count.leads}</td>
                <td className="px-4 py-3">{b.isActive ? <span className="text-emerald-700">Active</span> : "Inactive"}</td>
                <td className="px-4 py-3 text-right">
                  <div className="flex justify-end gap-2">
                    <BranchButton branch={{ id: b.id, name: b.name, city: b.city ?? "", cluster: b.cluster?.name ?? "" }} clusters={clusterNames} />
                    <BranchToggle id={b.id} isActive={b.isActive} />
                  </div>
                </td>
              </tr>
            ))}
            {branches.length === 0 && (
              <tr>
                <td colSpan={7}>
                  <EmptyState title="No branches yet" description="Add your first branch to start assigning Sales Officers." />
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
