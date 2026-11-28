import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { PageHeader, EmptyState } from "@/components/page-header";
import { ModelButton, ModelToggle, VariantChip, AddVariantsButton } from "./models-client";

export default async function ModelsPage() {
  await requireRole("ADMIN");
  const models = await prisma.carModel.findMany({
    orderBy: [{ isActive: "desc" }, { name: "asc" }],
    include: { variants: { orderBy: [{ isActive: "desc" }, { name: "asc" }] }, _count: { select: { leads: true } } },
  });

  return (
    <div>
      <PageHeader
        crumb="Admin / Settings"
        title="Models & Variants"
        description="These appear in the Qualified form. Inactive models and variants are hidden from new leads but kept on old ones."
        actions={<ModelButton />}
      />
      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        {models.map((m) => (
          <div key={m.id} className={`card p-5 ${m.isActive ? "" : "opacity-60"}`}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-semibold">{m.name}</h3>
                <p className="text-xs text-slate-500">
                  {m.variants.length} variants · {m._count.leads} leads {m.isActive ? "" : "· Inactive"}
                </p>
              </div>
              <div className="flex gap-2">
                <ModelButton model={{ id: m.id, name: m.name }} />
                <ModelToggle id={m.id} isActive={m.isActive} />
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              {m.variants.map((v) => (
                <VariantChip key={v.id} id={v.id} name={v.name} isActive={v.isActive} />
              ))}
              <AddVariantsButton modelId={m.id} modelName={m.name} />
            </div>
          </div>
        ))}
      </div>
      {models.length === 0 && (
        <div className="card mt-6">
          <EmptyState title="No models yet" description="Add the car models you sell, then add variants to each." />
        </div>
      )}
    </div>
  );
}
