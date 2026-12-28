import { countLeads } from "@/lib/lead-counts";
import { prisma } from "@/lib/db";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { startOfTodayIST, startOfTomorrowIST } from "@/lib/dates";
import { leadScope } from "@/lib/leads";
import { ROLE_LABELS } from "@/lib/roles";
import { Logo } from "@/components/logo";
import { MobileNav, Sidebar } from "@/components/sidebar";
import { UserMenu } from "@/components/user-menu";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();

  let counts = { fresh: 0, due: 0, overdue: 0, notifications: 0 };
  if (user.role === "ADMIN") {
    const scope = leadScope(user);
    const open = { status: { in: ["PENDING", "QUALIFIED"] as ("PENDING" | "QUALIFIED")[] } };
    const [fresh, due, overdue] = await Promise.all([
      countLeads({ ...scope, status: "FRESH" }),
      countLeads({ ...scope, ...open, nextFollowUpAt: { lt: startOfTomorrowIST() } }),
      countLeads({ ...scope, ...open, nextFollowUpAt: { lt: startOfTodayIST() } }),
    ]);
    counts = { fresh, due, overdue, notifications: 0 };
  }

  if (user.role === "CAC") {
    counts.notifications = await prisma.leadNotification.count({ where: { recipientId: user.id } });
  }

  // Sales Officers work from their dashboard; CACs also get a notification entry in the sidebar.
  const showNav = user.role !== "SALES_OFFICER";

  return (
    <div className="min-h-screen">
      {showNav && <Sidebar role={user.role} counts={counts} />}
      <div className={showNav ? "pb-16 md:pb-0 md:pl-60" : ""}>
        <header className="sticky top-0 z-10 flex h-16 items-center justify-between border-b border-slate-200 bg-white/90 px-4 backdrop-blur sm:px-6">
          <Link href="/dashboard" className={`flex items-center gap-2 ${showNav ? "md:hidden" : ""}`}>
            <Logo />
            <span className="font-semibold">Nippon CRM</span>
          </Link>
          {showNav && <div className="hidden md:block" />}
          <UserMenu name={user.name} email={user.email} roleLabel={ROLE_LABELS[user.role]} />
        </header>
        <main className="mx-auto max-w-[1600px] p-4 sm:p-6">{children}</main>
      </div>
      {showNav && <MobileNav role={user.role} counts={counts} />}
    </div>
  );
}
