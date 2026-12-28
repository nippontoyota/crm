import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { requireRole } from "@/lib/auth";
import { formatDate } from "@/lib/dates";
import { prisma } from "@/lib/db";
import { leadScope } from "@/lib/leads";
import { FlagRows } from "../leads/flag-log";

export default async function FlagsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const user = await requireRole("SALES_MANAGER");
  const closed = (await searchParams).tab === "closed";
  const lead = leadScope(user);
  const [flags, otherCount] = await Promise.all([
    prisma.leadFlag.findMany({
      where: { lead, closedAt: closed ? { not: null } : null },
      include: { lead: { select: { name: true } } },
      orderBy: [closed ? { closedAt: "asc" } : { openedAt: "asc" }, { id: "asc" }],
    }),
    prisma.leadFlag.count({ where: { lead, closedAt: closed ? null : { not: null } } }),
  ]);
  const days = new Map<string, typeof flags>();
  for (const flag of flags) {
    const day = formatDate(flag.closedAt ?? flag.openedAt);
    if (!days.has(day)) days.set(day, []);
    days.get(day)!.push(flag);
  }
  const tabs = [
    { label: "Open", href: "/flags", active: !closed },
    { label: "Closed", href: "/flags?tab=closed", active: closed },
  ];

  return (
    <>
      <PageHeader title="Flags" />
      <nav aria-label="Flag status" className="mt-4 flex gap-6 border-b border-slate-200 text-sm">
        {tabs.map(tab => (
          <Link key={tab.href} href={tab.href} aria-current={tab.active ? "page" : undefined}
            className={`flex items-center gap-2 border-b-2 py-3 font-medium focus-visible:outline-2 ${tab.active
              ? "border-brand-600 text-brand-700"
              : "border-transparent text-slate-600 hover:text-slate-900"}`}>
            {tab.label}
            <span className="tabular-nums">{tab.active ? flags.length : otherCount}</span>
          </Link>
        ))}
      </nav>
      {!flags.length && <p className="py-8 text-sm text-slate-600">{closed ? "No closed flags yet" : "No open flags"}</p>}
      {Array.from(days, ([day, entries]) => (
        <section className="mt-6" key={day}>
          <h2 className="mb-2 text-sm font-medium text-slate-600">{closed ? "Closed" : "Opened"} on {day}</h2>
          <div className="card px-4">
            <FlagRows flags={entries} canClose />
          </div>
        </section>
      ))}
    </>
  );
}
