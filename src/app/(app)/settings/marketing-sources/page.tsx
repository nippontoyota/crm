import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { PageHeader, EmptyState } from "@/components/page-header";
import { CategoryButton, CategoryToggle, SubCategoryChip, AddSubCategoriesButton } from "./marketing-sources-client";

export default async function MarketingSourcesPage() {
  await requireRole("ADMIN");
  const categories = await prisma.marketingCategory.findMany({
    orderBy: [{ isActive: "desc" }, { name: "asc" }],
    include: { subCategories: { orderBy: [{ isActive: "desc" }, { name: "asc" }] } },
  });

  return (
    <div>
      <PageHeader
        crumb="Admin / Settings"
        title="Marketing Sources"
        description="Categories and sub-categories that Marketing in-charges pick when adding a lead (e.g. Display → Mall Display). Inactive options stay on existing leads but are hidden from new selections."
        actions={<CategoryButton />}
      />
      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        {categories.map((c) => (
          <div key={c.id} className={`card p-5 ${c.isActive ? "" : "opacity-60"}`}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-semibold">{c.name}</h3>
                <p className="text-xs text-slate-500">
                  {c.subCategories.length} sub-categor{c.subCategories.length === 1 ? "y" : "ies"} {c.isActive ? "" : "· Inactive"}
                </p>
              </div>
              <div className="flex gap-2">
                <CategoryButton category={{ id: c.id, name: c.name }} />
                <CategoryToggle id={c.id} isActive={c.isActive} />
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              {c.subCategories.map((sub) => <SubCategoryChip key={sub.id} {...sub} />)}
              {!c.subCategories.length && <span className="text-xs text-slate-400">No sub-categories configured</span>}
            </div>
            <div className="mt-3">
              <AddSubCategoriesButton categoryId={c.id} categoryName={c.name} />
            </div>
          </div>
        ))}
      </div>
      {categories.length === 0 && (
        <div className="card mt-6">
          <EmptyState title="No marketing categories yet" description="Add the categories you want Marketing in-charges to pick from, then add sub-categories under each." />
        </div>
      )}
    </div>
  );
}
