import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { PageHeader, EmptyState } from "@/components/page-header";
import { ICROP_SOURCE_LABEL, ICROP_SUB_SOURCE_LABEL } from "@/lib/icrop-sources";
import { SourceButton, SourceToggle, SubSourceChip, SubSourceEditButton, AddSubSourcesButton, SyncIcropSourcesButton } from "./sources-client";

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
        description="Manage the lead sources you report on. Map each to the matching i-CROP Mode/Source so the automation can push leads correctly. Sub-source options cascade on the parent source's i-CROP code. Use 'Sync i-CROP catalog' to import the exact i-CROP source/sub-source list from the activity-result reference."
        actions={
          <div className="flex items-center gap-2">
            <SyncIcropSourcesButton />
            <SourceButton />
          </div>
        }
      />
      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        {sources.map((s) => {
          const parentIcropLabel = s.icropSourceCode ? ICROP_SOURCE_LABEL[s.icropSourceCode] : null;
          return (
          <div key={s.id} className={`card p-5 ${s.isActive ? "" : "opacity-60"}`}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-semibold">{s.name}</h3>
                <p className="text-xs text-slate-500">
                  {s.subSources.length} sub-source{s.subSources.length === 1 ? "" : "s"} {s.isActive ? "" : "· Inactive"}
                </p>
                <p className="mt-0.5 text-xs">
                  {s.icropSourceCode ? (
                    <span className="text-slate-500">i-CROP: <span className="font-medium text-slate-700">{parentIcropLabel ?? s.icropSourceCode}</span> <span className="text-slate-400">({s.icropSourceCode})</span></span>
                  ) : (
                    <span className="text-amber-600">i-CROP: not mapped</span>
                  )}
                </p>
              </div>
              <div className="flex gap-2">
                <SourceButton
                  source={{ id: s.id, name: s.name, icropSourceCode: s.icropSourceCode }}
                  existingSubSourceCodes={s.subSources.map((sub) => sub.icropSubSourceCode).filter((v): v is string => !!v)}
                />
                <SourceToggle id={s.id} isActive={s.isActive} />
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              {s.subSources.map((sub) => (
                <SubSourceEditButton
                  key={sub.id}
                  sub={{ id: sub.id, name: sub.name, isActive: sub.isActive, icropSubSourceCode: sub.icropSubSourceCode }}
                  parentIcropSourceCode={s.icropSourceCode}
                  parentIcropLabel={parentIcropLabel ?? null}
                  mappedLabel={ICROP_SUB_SOURCE_LABEL(s.icropSourceCode, sub.icropSubSourceCode)}
                >
                  <SubSourceChip id={sub.id} name={sub.name} isActive={sub.isActive} icropSubSourceCode={sub.icropSubSourceCode} mappedLabel={ICROP_SUB_SOURCE_LABEL(s.icropSourceCode, sub.icropSubSourceCode)} />
                </SubSourceEditButton>
              ))}
              {!s.subSources.length && <span className="text-xs text-slate-400">No sub-sources configured</span>}
            </div>
            <div className="mt-3">
              <AddSubSourcesButton
                sourceId={s.id}
                sourceName={s.name}
                parentIcropSourceCode={s.icropSourceCode}
                existingIcropCodes={s.subSources.map((sub) => sub.icropSubSourceCode).filter((v): v is string => !!v)}
              />
            </div>
          </div>
          );
        })}
      </div>
      {sources.length === 0 && (
        <div className="card mt-6">
          <EmptyState title="No sources yet" description="Add the lead sources you want to track, then add sub-sources under each." />
        </div>
      )}
    </div>
  );
}
