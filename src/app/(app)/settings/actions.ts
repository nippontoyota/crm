"use server";

import crypto from "node:crypto";
import { revalidatePath, revalidateTag } from "next/cache";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { assertRole } from "@/lib/auth";
import { fieldErrors, optionalString } from "@/lib/validation";
import { LEAD_SOURCES } from "@/lib/lead-options";
import type { FormState } from "@/components/ui";

function isUnique(e: unknown) {
  return e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";
}

/* ---------- Branches ---------- */

const BranchSchema = z.object({
  id: optionalString(),
  name: z.string().trim().min(2, "Enter a branch name").max(60),
  city: optionalString(z.string().max(60)),
  cluster: z.string({ message: "Enter the cluster" }).trim().min(2, "Enter the cluster").max(60),
});

export async function saveBranch(_: FormState, fd: FormData): Promise<FormState> {
  await assertRole("ADMIN");
  const parsed = BranchSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };
  const { id, name, city, cluster } = parsed.data;
  // Reuse a cluster with the same name (any case), otherwise create it.
  const existing = await prisma.cluster.findFirst({ where: { name: { equals: cluster, mode: "insensitive" } }, select: { id: true } });
  const clusterId = existing?.id ?? (await prisma.cluster.create({ data: { name: cluster }, select: { id: true } })).id;
  try {
    if (id) await prisma.branch.update({ where: { id }, data: { name, city: city ?? null, clusterId } });
    else await prisma.branch.create({ data: { name, city, clusterId } });
  } catch (e) {
    if (isUnique(e)) return { fieldErrors: { name: "A branch with this name already exists" } };
    throw e;
  }
  // Remove clusters that no longer have any branch (e.g. after a rename).
  await prisma.cluster.deleteMany({ where: { branches: { none: {} } } });
  revalidateTag("lead-options");
  revalidatePath("/settings/branches");
  return { ok: true, message: id ? "Branch updated" : `Branch "${name}" added` };
}

export async function setBranchActive(id: string, isActive: boolean) {
  await assertRole("ADMIN");
  await prisma.branch.update({ where: { id }, data: { isActive } });
  revalidateTag("lead-options");
  revalidatePath("/settings/branches");
}

export async function saveCluster(_: FormState, fd: FormData): Promise<FormState> {
  await assertRole("ADMIN");
  const parsed = z
    .object({ id: optionalString(), name: z.string().trim().min(2, "Enter a cluster name").max(60) })
    .safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };
  const { id, name } = parsed.data;
  try {
    if (id) await prisma.cluster.update({ where: { id }, data: { name } });
    else await prisma.cluster.create({ data: { name } });
  } catch (e) {
    if (isUnique(e)) return { fieldErrors: { name: "A cluster with this name already exists" } };
    throw e;
  }
  revalidateTag("lead-options");
  revalidatePath("/settings/branches");
  return { ok: true, message: id ? "Cluster renamed" : `Cluster "${name}" added` };
}

export async function setBranchCluster(branchId: string, clusterId: string | null) {
  await assertRole("ADMIN");
  await prisma.branch.update({ where: { id: branchId }, data: { clusterId } });
  // Remove clusters that no longer have any branch.
  await prisma.cluster.deleteMany({ where: { branches: { none: {} } } });
  revalidateTag("lead-options");
  revalidatePath("/settings/branches");
}

/* ---------- Models & variants ---------- */

export async function saveModel(_: FormState, fd: FormData): Promise<FormState> {
  await assertRole("ADMIN");
  const parsed = z
    .object({ id: optionalString(), name: z.string().trim().min(1, "Enter a model name").max(60) })
    .safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };
  const { id, name } = parsed.data;
  try {
    if (id) await prisma.carModel.update({ where: { id }, data: { name } });
    else await prisma.carModel.create({ data: { name } });
  } catch (e) {
    if (isUnique(e)) return { fieldErrors: { name: "This model already exists" } };
    throw e;
  }
  revalidateTag("lead-options");
  revalidatePath("/settings/models");
  return { ok: true, message: id ? "Model renamed" : `Model "${name}" added` };
}

export async function addVariants(_: FormState, fd: FormData): Promise<FormState> {
  await assertRole("ADMIN");
  const parsed = z
    .object({ modelId: z.string().min(1), names: z.string().trim().min(1, "Enter at least one suffix") })
    .safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };

  // One variant per line or comma-separated.
  const names = [...new Set(parsed.data.names.split(/[\n,]/).map((s) => s.trim()).filter(Boolean))];
  const existing = await prisma.variant.findMany({ where: { modelId: parsed.data.modelId }, select: { name: true } });
  const have = new Set(existing.map((v) => v.name.toLowerCase()));
  const toAdd = names.filter((n) => !have.has(n.toLowerCase()));
  if (toAdd.length === 0) return { fieldErrors: { names: "These suffixes already exist" } };

  await prisma.variant.createMany({ data: toAdd.map((name) => ({ name, modelId: parsed.data.modelId })) });
  revalidateTag("lead-options");
  revalidatePath("/settings/models");
  return { ok: true, message: `${toAdd.length} suffix${toAdd.length > 1 ? "es" : ""} added` };
}

export async function addVariantColors(_: FormState, fd: FormData): Promise<FormState> {
  await assertRole("ADMIN");
  const parsed = z
    .object({ variantId: z.string().min(1), names: z.string().trim().min(1, "Enter at least one color") })
    .safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };

  const suffix = await prisma.variant.findUnique({ where: { id: parsed.data.variantId }, select: { id: true } });
  if (!suffix) return { fieldErrors: { names: "Select a valid suffix" } };
  const namesByToken = new Map<string, string>();
  for (const name of parsed.data.names.split(/[\n,]/).map(value => value.trim()).filter(Boolean)) {
    const token = name.toLocaleLowerCase("en-US");
    if (!namesByToken.has(token)) namesByToken.set(token, name);
  }
  const names = [...namesByToken.values()];
  const existing = await prisma.variantColor.findMany({ where: { variantId: suffix.id }, select: { name: true } });
  const have = new Set(existing.map(color => color.name.toLocaleLowerCase("en-US")));
  const toAdd = names.filter(name => !have.has(name.toLocaleLowerCase("en-US")));
  if (toAdd.length === 0) return { fieldErrors: { names: "These colors already exist under this suffix" } };

  await prisma.variantColor.createMany({ data: toAdd.map(name => ({ name, variantId: suffix.id })) });
  revalidateTag("lead-options");
  revalidatePath("/settings/models");
  return { ok: true, message: `${toAdd.length} color${toAdd.length === 1 ? "" : "s"} added` };
}

export async function setModelActive(id: string, isActive: boolean) {
  await assertRole("ADMIN");
  await prisma.carModel.update({ where: { id }, data: { isActive } });
  revalidateTag("lead-options");
  revalidatePath("/settings/models");
}

export async function setVariantActive(id: string, isActive: boolean) {
  await assertRole("ADMIN");
  await prisma.variant.update({ where: { id }, data: { isActive } });
  revalidateTag("lead-options");
  revalidatePath("/settings/models");
}

export async function setVariantColorActive(id: string, isActive: boolean) {
  await assertRole("ADMIN");
  await prisma.variantColor.update({ where: { id }, data: { isActive } });
  revalidateTag("lead-options");
  revalidatePath("/settings/models");
}

/* ---------- Sources & sub-sources ---------- */

const SourceSchema = z.object({
  id: optionalString(),
  name: z.string().trim().min(2, "Enter a source name").max(60),
  icropSourceCode: optionalString(z.string().max(20)),
});

export async function saveSource(_: FormState, fd: FormData): Promise<FormState> {
  await assertRole("ADMIN");
  const parsed = SourceSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };
  const { id, name, icropSourceCode } = parsed.data;
  // Clear sub-source i-CROP mappings when the parent's i-CROP code changes: Source2 options cascade on Source1.
  try {
    if (id) {
      const prev = await prisma.source.findUnique({ where: { id }, select: { icropSourceCode: true } });
      await prisma.source.update({ where: { id }, data: { name, icropSourceCode: icropSourceCode ?? null } });
      if (prev && prev.icropSourceCode !== (icropSourceCode ?? null)) {
        await prisma.subSource.updateMany({ where: { sourceId: id }, data: { icropSubSourceCode: null } });
      }
    } else {
      await prisma.source.create({ data: { name, icropSourceCode: icropSourceCode ?? null } });
    }
  } catch (e) {
    if (isUnique(e)) return { fieldErrors: { name: "A source with this name already exists" } };
    throw e;
  }
  revalidateTag("lead-options");
  revalidatePath("/settings/sources");
  return { ok: true, message: id ? "Source updated" : `Source "${name}" added` };
}

const SubSourceSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1, "Enter a sub-source name").max(60),
  icropSubSourceCode: optionalString(z.string().max(20)),
});

export async function saveSubSource(_: FormState, fd: FormData): Promise<FormState> {
  await assertRole("ADMIN");
  const parsed = SubSourceSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };
  const { id, name, icropSubSourceCode } = parsed.data;
  try {
    await prisma.subSource.update({ where: { id }, data: { name, icropSubSourceCode: icropSubSourceCode ?? null } });
  } catch (e) {
    if (isUnique(e)) return { fieldErrors: { name: "A sub-source with this name already exists under this source" } };
    throw e;
  }
  revalidateTag("lead-options");
  revalidatePath("/settings/sources");
  return { ok: true, message: "Sub-source updated" };
}

export async function setSourceActive(id: string, isActive: boolean) {
  await assertRole("ADMIN");
  await prisma.source.update({ where: { id }, data: { isActive } });
  revalidateTag("lead-options");
  revalidatePath("/settings/sources");
}

export async function addSubSources(_: FormState, fd: FormData): Promise<FormState> {
  await assertRole("ADMIN");
  const parsed = z
    .object({ sourceId: z.string().min(1), names: z.string().trim().min(1, "Enter at least one sub-source") })
    .safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };

  const source = await prisma.source.findUnique({ where: { id: parsed.data.sourceId }, select: { id: true } });
  if (!source) return { fieldErrors: { names: "Select a valid source" } };

  const names = [...new Set(parsed.data.names.split(/[\n,]/).map((s) => s.trim()).filter(Boolean))];
  const existing = await prisma.subSource.findMany({ where: { sourceId: source.id }, select: { name: true } });
  const have = new Set(existing.map((s) => s.name.toLocaleLowerCase("en-US")));
  const toAdd = names.filter((n) => !have.has(n.toLocaleLowerCase("en-US")));
  if (toAdd.length === 0) return { fieldErrors: { names: "These sub-sources already exist" } };

  await prisma.subSource.createMany({ data: toAdd.map((name) => ({ name, sourceId: source.id })) });
  revalidateTag("lead-options");
  revalidatePath("/settings/sources");
  return { ok: true, message: `${toAdd.length} sub-source${toAdd.length === 1 ? "" : "s"} added` };
}

export async function setSubSourceActive(id: string, isActive: boolean) {
  await assertRole("ADMIN");
  await prisma.subSource.update({ where: { id }, data: { isActive } });
  revalidateTag("lead-options");
  revalidatePath("/settings/sources");
}

/* ---------- Marketing categories & sub-categories ---------- */

const MarketingCategorySchema = z.object({
  id: optionalString(),
  name: z.string().trim().min(2, "Enter a category name").max(60),
});

export async function saveMarketingCategory(_: FormState, fd: FormData): Promise<FormState> {
  await assertRole("ADMIN");
  const parsed = MarketingCategorySchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };
  const { id, name } = parsed.data;
  try {
    if (id) await prisma.marketingCategory.update({ where: { id }, data: { name } });
    else await prisma.marketingCategory.create({ data: { name } });
  } catch (e) {
    if (isUnique(e)) return { fieldErrors: { name: "A category with this name already exists" } };
    throw e;
  }
  revalidateTag("lead-options");
  revalidatePath("/settings/marketing-sources");
  return { ok: true, message: id ? "Category renamed" : `Category "${name}" added` };
}

export async function setMarketingCategoryActive(id: string, isActive: boolean) {
  await assertRole("ADMIN");
  await prisma.marketingCategory.update({ where: { id }, data: { isActive } });
  revalidateTag("lead-options");
  revalidatePath("/settings/marketing-sources");
}

export async function addMarketingSubCategories(_: FormState, fd: FormData): Promise<FormState> {
  await assertRole("ADMIN");
  const parsed = z
    .object({ categoryId: z.string().min(1), names: z.string().trim().min(1, "Enter at least one sub-category") })
    .safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };

  const category = await prisma.marketingCategory.findUnique({ where: { id: parsed.data.categoryId }, select: { id: true } });
  if (!category) return { fieldErrors: { names: "Select a valid category" } };

  const names = [...new Set(parsed.data.names.split(/[\n,]/).map((s) => s.trim()).filter(Boolean))];
  const existing = await prisma.marketingSubCategory.findMany({ where: { categoryId: category.id }, select: { name: true } });
  const have = new Set(existing.map((s) => s.name.toLocaleLowerCase("en-US")));
  const toAdd = names.filter((n) => !have.has(n.toLocaleLowerCase("en-US")));
  if (toAdd.length === 0) return { fieldErrors: { names: "These sub-categories already exist" } };

  await prisma.marketingSubCategory.createMany({ data: toAdd.map((name) => ({ name, categoryId: category.id })) });
  revalidateTag("lead-options");
  revalidatePath("/settings/marketing-sources");
  return { ok: true, message: `${toAdd.length} sub-categor${toAdd.length === 1 ? "y" : "ies"} added` };
}

export async function setMarketingSubCategoryActive(id: string, isActive: boolean) {
  await assertRole("ADMIN");
  await prisma.marketingSubCategory.update({ where: { id }, data: { isActive } });
  revalidateTag("lead-options");
  revalidatePath("/settings/marketing-sources");
}

/* ---------- API keys ---------- */

export async function createApiKey(_: FormState, fd: FormData): Promise<FormState> {
  await assertRole("ADMIN");
  const parsed = z
    .object({
      name: z.string().trim().min(2, "Enter a name, e.g. CarWale production").max(60),
      source: z.enum(LEAD_SOURCES, { message: "Select the lead source" }),
    })
    .safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };

  const key = `nck_${crypto.randomBytes(24).toString("hex")}`;
  await prisma.apiKey.create({
    data: {
      ...parsed.data,
      keyHash: crypto.createHash("sha256").update(key).digest("hex"),
      prefix: key.slice(0, 12),
    },
  });
  revalidatePath("/settings/api-keys");
  // The plain key is shown once and never stored.
  return { ok: true, message: "API key created", data: key };
}

export async function revokeApiKey(id: string) {
  await assertRole("ADMIN");
  await prisma.apiKey.update({ where: { id }, data: { isActive: false } });
  revalidatePath("/settings/api-keys");
}
