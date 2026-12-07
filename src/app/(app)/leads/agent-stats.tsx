import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { CalendarPlus, CheckCircle2, ListPlus, Percent, type LucideIcon } from "lucide-react";
import { prisma } from "@/lib/db";
import { startOfMonthIST } from "@/lib/dates";

/** KPI cards for a Marketing Agent: leads they punched and how many the CAC team qualified. */
export async function AgentStats({ userId }: { userId: string }) {
  const count = (where: Prisma.LeadWhereInput) => prisma.lead.count({ where: { createdById: userId, ...where } });
  const month = startOfMonthIST();
  const [total, thisMonth, qualified, qualifiedMonth] = await Promise.all([
    count({}),
    count({ createdAt: { gte: month } }),
    count({ status: "QUALIFIED" }),
    count({ status: "QUALIFIED", createdAt: { gte: month } }),
  ]);
  const rate = total ? Math.round((qualified / total) * 100) : 0;

  const cards: { label: string; value: string | number; sub?: string; icon: LucideIcon; href?: string }[] = [
    { label: "Leads punched", value: total, icon: ListPlus, href: "/leads" },
    { label: "Punched this month", value: thisMonth, icon: CalendarPlus },
    { label: "Qualified by CAC", value: qualified, sub: `${qualifiedMonth} from this month's leads`, icon: CheckCircle2, href: "/leads?status=QUALIFIED" },
    { label: "Qualification rate", value: `${rate}%`, sub: "of all leads punched", icon: Percent },
  ];

  return (
    <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {cards.map((c) => {
        const Icon = c.icon;
        const body = (
          <>
            <div className="flex items-center justify-between">
              <p className="text-sm text-slate-500">{c.label}</p>
              <span className="grid h-9 w-9 place-items-center rounded-lg bg-brand-50 text-brand-600"><Icon size={18} /></span>
            </div>
            <p className="mt-3 text-3xl font-semibold">{c.value}</p>
            {c.sub && <p className="mt-1 text-xs text-slate-500">{c.sub}</p>}
          </>
        );
        return c.href ? (
          <Link key={c.label} href={c.href} className="card p-5 transition-shadow hover:shadow-md">{body}</Link>
        ) : (
          <div key={c.label} className="card p-5">{body}</div>
        );
      })}
    </div>
  );
}
