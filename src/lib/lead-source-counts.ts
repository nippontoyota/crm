import "server-only";
import { prisma } from "@/lib/db";
import { LEGACY_TELE_IN_SUB_SOURCES, TELE_IN_SUB_SOURCES } from "@/lib/lead-options";

/** Counts Tele-in sub-sources in the most recently completed Excel upload. */
export async function getLatestUploadSubSourceCounts(): Promise<Record<string, number>> {
  const latest = await prisma.leadUpload.findFirst({ orderBy: [{ createdAt: "desc" }, { id: "desc" }], select: { id: true } });
  const counts: Record<string, number> = Object.fromEntries(TELE_IN_SUB_SOURCES.map(source => [source, 0]));
  if (!latest) return counts;

  const groups = await prisma.lead.groupBy({
    by: ["source", "leadSubSource"],
    where: { uploadId: latest.id },
    _count: { _all: true },
  });
  for (const group of groups) {
    const source = group.source.trim().toLocaleLowerCase("en-US");
    const subSource = group.leadSubSource?.trim().toLocaleUpperCase("en-US")
      ?? TELE_IN_SUB_SOURCES.find(value => value.toLocaleLowerCase("en-US") === source)
      ?? LEGACY_TELE_IN_SUB_SOURCES[source];
    if (source === "tele-in" && subSource && subSource in counts) counts[subSource] += group._count._all;
    else if (source !== "cac teleout" && subSource && subSource in counts) counts[subSource] += group._count._all;
  }
  return counts;
}
