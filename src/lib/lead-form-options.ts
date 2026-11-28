import "server-only";
import { prisma } from "./db";

export type ModelOption = { id: string; name: string; variants: { id: string; name: string }[] };
export type BranchOption = { id: string; name: string; salesOfficers: { id: string; name: string }[] };
export type QualifiedOptions = { models: ModelOption[]; branches: BranchOption[] };

/** Active models (with variants) and branches (with their active Sales Officers) for the Qualified form. */
export async function getQualifiedOptions(): Promise<QualifiedOptions> {
  const [models, branches] = await Promise.all([
    prisma.carModel.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true, variants: { where: { isActive: true }, orderBy: { name: "asc" }, select: { id: true, name: true } } },
    }),
    prisma.branch.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        users: { where: { role: "SALES_OFFICER", isActive: true }, orderBy: { name: "asc" }, select: { id: true, name: true } },
      },
    }),
  ]);
  return { models, branches: branches.map((b) => ({ id: b.id, name: b.name, salesOfficers: b.users })) };
}

export async function getActiveCacs() {
  return prisma.user.findMany({ where: { role: "CAC", isActive: true }, orderBy: { name: "asc" }, select: { id: true, name: true } });
}
