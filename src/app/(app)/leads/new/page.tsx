import { requireRole } from "@/lib/auth";
import { todayIST } from "@/lib/dates";
import { prisma } from "@/lib/db";
import { getActiveCacs, getQualifiedOptions } from "@/lib/lead-form-options";
import { getLatestUploadSubSourceCounts } from "@/lib/lead-source-counts";
import { PageHeader } from "@/components/page-header";
import { AddLeadForm } from "./add-lead-form";

export default async function NewLeadPage() {
  const user = await requireRole("ADMIN", "SUB_ADMIN", "CAC", "MARKETING_AGENT");
  const isMarketing = user.role === "MARKETING_AGENT";
  const isAdminLike = user.role === "ADMIN" || user.role === "SUB_ADMIN";
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  // Admin / Sub-admin / CAC pick from the DB-managed Source/SubSource catalog (Admin → Sources).
  // Sales Officers keep their own short list (walk-in / cold call / service reference) which lives in lead-options.
  // Marketing Agents use their own Category/Sub-category.
  const needsDbSources = isAdminLike || user.role === "CAC";
  const [options, cacs, subSourceCounts, marketingCategories, marketingPlans, dbSources] = await Promise.all([
    getQualifiedOptions(),
    isAdminLike ? getActiveCacs() : [],
    isAdminLike || user.role === "CAC" ? getLatestUploadSubSourceCounts() : Promise.resolve({}),
    isMarketing
      ? prisma.marketingCategory.findMany({
          where: { isActive: true },
          orderBy: { name: "asc" },
          include: { subCategories: { where: { isActive: true }, orderBy: { name: "asc" }, select: { id: true, name: true } } },
        })
      : Promise.resolve([]),
    isMarketing && user.branchId
      ? prisma.marketingPlan.findMany({
          where: { branchId: user.branchId, fromDate: { lte: today }, toDate: { gte: today } },
          orderBy: { createdAt: "desc" },
          select: { id: true, t3drId: true, subCategoryId: true, categoryId: true },
        })
      : Promise.resolve([]),
    needsDbSources
      ? prisma.source.findMany({
          where: { isActive: true },
          orderBy: { name: "asc" },
          select: {
            id: true, name: true,
            subSources: { where: { isActive: true }, orderBy: { name: "asc" }, select: { id: true, name: true } },
          },
        })
      : Promise.resolve([]),
  ]);

  const description = {
    CAC: "Add a lead you have already spoken to. It is saved as Qualified and handed to the Sales Officer you choose.",
    MARKETING_AGENT: "The lead goes to the CAC team automatically.",
    ADMIN: "Add a single lead and choose who gets it.",
    SUB_ADMIN: "Add a single lead and choose who gets it.",
  }[user.role as "CAC" | "MARKETING_AGENT" | "ADMIN" | "SUB_ADMIN"];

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
        marketingPlans={marketingPlans}
        dbSources={dbSources}
      />
    </div>
  );
}
