import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { PageHeader, EmptyState } from "@/components/page-header";
import { SourceButton, SourceToggle, SubSourceChip, AddSubSourcesButton } from "./sources-client";

export default async function SourcesPage() {
  await requireRole("ADMIN");
  const sources = await prisma.source.findMany({
    orderBy: [{ isActive: "desc" }, { name: "asc" }],
    include: { subSources: { orderBy: [{ isActive: "desc" }, { name: "asc" }] } },
  });

  return (
    <div>
      <PageHeader
        crumb="Admin / Settings"
        title="Sources & Sub-sources"
        description="Manage the lead sources you report on. Each source can have its own sub-sources (e.g. Tele-in → GOOGLE, CARWALE). Inactive options stay on existing leads but are hidden from new selections."
        actions={<SourceButton />}
      />
      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        {sources.map((s) => (
          <div key={s.id} className={`card p-5 ${s.isActive ? "" : "opacity-60"}`}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-semibold">{s.name}</h3>
                <p className="text-xs text-slate-500">
                  {s.subSources.length} sub-source{s.subSources.length === 1 ? "" : "s"} {s.isActive ? "" : "· Inactive"}
                </p>
              </div>
              <div className="flex gap-2">
                <SourceButton source={{ id: s.id, name: s.name }} />
                <SourceToggle id={s.id} isActive={s.isActive} />
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              {s.subSources.map((sub) => <SubSourceChip key={sub.id} {...sub} />)}
              {!s.subSources.length && <span className="text-xs text-slate-400">No sub-sources configured</span>}
            </div>
            <div className="mt-3">
              <AddSubSourcesButton sourceId={s.id} sourceName={s.name} />
            </div>
          </div>
        ))}
      </div>
      {sources.length === 0 && (
        <div className="card mt-6">
          <EmptyState title="No sources yet" description="Add the lead sources you want to track, then add sub-sources under each." />
        </div>
      )}
    </div>
  );
}
