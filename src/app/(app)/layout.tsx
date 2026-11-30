import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { startOfTodayIST, startOfTomorrowIST } from "@/lib/dates";
import { leadScope } from "@/lib/leads";
import { ROLE_LABELS } from "@/lib/roles";
import { MobileNav, Sidebar } from "@/components/sidebar";
import { UserMenu } from "@/components/user-menu";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();

  let counts = { fresh: 0, due: 0, overdue: 0 };
  if (user.role === "ADMIN") {
    const scope = leadScope(user);
    const open = { status: { in: ["PENDING", "QUALIFIED"] as ("PENDING" | "QUALIFIED")[] } };
    const [fresh, due, overdue] = await Promise.all([
      prisma.lead.count({ where: { ...scope, status: "FRESH" } }),
      prisma.lead.count({ where: { ...scope, ...open, nextFollowUpAt: { lt: startOfTomorrowIST() } } }),
      prisma.lead.count({ where: { ...scope, ...open, nextFollowUpAt: { lt: startOfTodayIST() } } }),
    ]);
    counts = { fresh, due, overdue };
  }

  // CAC and Sales Officers work entirely from the dashboard (quick actions switch the list), so no side navigation.
  const showNav = user.role !== "CAC" && user.role !== "SALES_OFFICER";

  return (
    <div className="min-h-screen">
      {showNav && <Sidebar role={user.role} counts={counts} />}
      <div className={showNav ? "pb-16 md:pb-0 md:pl-60" : ""}>
        <header className="sticky top-0 z-10 flex h-16 items-center justify-between border-b border-slate-200 bg-white/90 px-4 backdrop-blur sm:px-6">
          <Link href="/dashboard" className={`flex items-center gap-2 ${showNav ? "md:hidden" : ""}`}>
            <div className="grid h-8 w-8 place-items-center rounded-lg bg-brand-600 text-sm font-bold text-white">N</div>
            <span className="font-semibold">Nippon CRM</span>
          </Link>
          {showNav && <div className="hidden md:block" />}
          <UserMenu name={user.name} email={user.email} roleLabel={ROLE_LABELS[user.role]} />
        </header>
        <main className="mx-auto max-w-7xl p-4 sm:p-6">{children}</main>
      </div>
      {showNav && <MobileNav role={user.role} counts={counts} />}
    </div>
  );
}
