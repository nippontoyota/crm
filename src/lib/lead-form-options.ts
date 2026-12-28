import "server-only";
import { unstable_cache } from "next/cache";
import { COLLECT_QUALIFIED_ADDRESS } from "./lead-options";
import { tlAssignmentsMTD } from "./tl-assignments";
import { todayIST } from "./dates";
import { prisma } from "./db";

export type ModelOption = { id: string; name: string; variants: { id: string; name: string }[] };
/** Team Leaders belong to a branch; each one has their own Sales Officers. */
export type TeamLeaderOption = { id: string; name: string; mtdLeads: number; salesOfficers: { id: string; name: string }[] };
export type BranchOption = { id: string; name: string; teamLeaders: TeamLeaderOption[] };
export type GeoOption = { id: string; name: string };
export type QualifiedOptions = { models: ModelOption[]; branches: BranchOption[]; states: GeoOption[] };

/** Active models (with variants), branches (with their active Team Leaders and each TL's Sales Officers) and address states for the Qualified form. */
async function loadQualifiedOptions(): Promise<QualifiedOptions> {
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
        users: {
          where: { role: "TEAM_LEADER", isActive: true },
          orderBy: { name: "asc" },
          select: {
            id: true, name: true,
            _count: {
              select: {
                tlLeads: { where: tlAssignmentsMTD() },
              },
            },
            teamMembers: { where: { role: "SALES_OFFICER", isActive: true }, orderBy: { name: "asc" }, select: { id: true, name: true } },
          },
        },
      },
    }),
    COLLECT_QUALIFIED_ADDRESS
      ? prisma.geoState.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } })
      : [],
  ]);
  return {
    models,
    branches: branches.map((b) => ({
      id: b.id, name: b.name,
      teamLeaders: b.users.map((tl) => ({ id: tl.id, name: tl.name, mtdLeads: tl._count.tlLeads, salesOfficers: tl.teamMembers })),
    })),
    states,
  };
}

export function getQualifiedOptions() {
  return unstable_cache(loadQualifiedOptions, ["qualification-options-tl-mtd", todayIST()], {
    revalidate: 30, tags: ["lead-options", "lead-counts"],
  })();
}

export const getActiveCacs = unstable_cache(async () => {
  return prisma.user.findMany({ where: { role: "CAC", isActive: true }, orderBy: { name: "asc" }, select: { id: true, name: true } });
}, ["active-cacs"], { revalidate: 60, tags: ["lead-options"] });
