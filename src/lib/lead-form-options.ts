import "server-only";
import { prisma } from "./db";

export type ModelOption = { id: string; name: string; variants: { id: string; name: string }[] };
export type BranchOption = { id: string; name: string; salesOfficers: { id: string; name: string }[] };
export type GeoOption = { id: string; name: string };
export type QualifiedOptions = { models: ModelOption[]; branches: BranchOption[]; states: GeoOption[] };

/** Active models (with variants), branches (with their active Sales Officers) and address states for the Qualified form. */
export async function getQualifiedOptions(): Promise<QualifiedOptions> {
  const [models, branches, states] = await Promise.all([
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
    prisma.geoState.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  return { models, branches: branches.map((b) => ({ id: b.id, name: b.name, salesOfficers: b.users })), states };
}

export async function getActiveCacs() {
  return prisma.user.findMany({ where: { role: "CAC", isActive: true }, orderBy: { name: "asc" }, select: { id: true, name: true } });
}
