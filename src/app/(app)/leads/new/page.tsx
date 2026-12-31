import { requireRole } from "@/lib/auth";
import { todayIST } from "@/lib/dates";
import { prisma } from "@/lib/db";
import { getActiveCacs, getQualifiedOptions } from "@/lib/lead-form-options";
import { getLatestUploadSubSourceCounts } from "@/lib/lead-source-counts";
import { PageHeader } from "@/components/page-header";
import { AddLeadForm } from "./add-lead-form";

export default async function NewLeadPage() {
  const user = await requireRole("ADMIN", "CAC", "MARKETING_AGENT");
  const [options, cacs, subSourceCounts, marketingCategories] = await Promise.all([
    getQualifiedOptions(),
    user.role === "ADMIN" ? getActiveCacs() : [],
    user.role === "ADMIN" || user.role === "CAC" ? getLatestUploadSubSourceCounts() : Promise.resolve({}),
    user.role === "MARKETING_AGENT"
      ? prisma.marketingCategory.findMany({
          where: { isActive: true },
          orderBy: { name: "asc" },
          include: { subCategories: { where: { isActive: true }, orderBy: { name: "asc" }, select: { id: true, name: true } } },
        })
      : Promise.resolve([]),
  ]);

  const description = {
    CAC: "Add a lead you have already spoken to. It is saved as Qualified and handed to the Sales Officer you choose.",
    MARKETING_AGENT: "The lead goes to the CAC team automatically.",
    ADMIN: "Add a single lead and choose who gets it.",
  }[user.role as "CAC" | "MARKETING_AGENT" | "ADMIN"];

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader crumb="Leads" title="Add lead" description={description} />
      <AddLeadForm
        role={user.role}
        options={options}
        cacs={cacs}
        subSourceCounts={subSourceCounts}
        today={todayIST()}
        marketingCategories={marketingCategories.map((c) => ({
          id: c.id,
          name: c.name,
          subCategories: c.subCategories,
        }))}
      />
    </div>
  );
}
