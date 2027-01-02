"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  LayoutDashboard, Flag, Inbox, CalendarClock, List, Plus, Upload, Users, Building2, Car, KeyRound, Bell, Tag, BookUser, type LucideIcon,
} from "lucide-react";
import { Logo } from "@/components/logo";
import type { Role } from "@prisma/client";

type Item = { href: string; label: string; icon: LucideIcon; badge?: number; badgeTone?: "red" | "brand"; exact?: boolean; view?: string };
type Group = { title?: string; items: Item[] };

function navFor(role: Role, counts: { due: number; overdue: number; notifications: number }): Group[] {
  const dashboard: Item = { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, exact: true };
  switch (role) {
    case "ADMIN":
      return [
        {
          items: [
            dashboard,
            { href: "/leads", label: "All Leads", icon: List, exact: true },
            { href: "/leads/follow-ups", label: "Follow-ups", icon: CalendarClock, badge: counts.due, badgeTone: counts.overdue ? "red" : "brand" },
            { href: "/leads/upload", label: "Leads Assign", icon: Upload },
            { href: "/dashboard/upload-to-icrop", label: "Upload to i-CROP", icon: CalendarClock },
            { href: "/leads/new", label: "Add Lead", icon: Plus },
          ],
        },
        {
          title: "Admin",
          items: [
            { href: "/users", label: "Users", icon: Users },
            { href: "/settings/branches", label: "Branches", icon: Building2 },
            { href: "/settings/models", label: "Models & Suffixes", icon: Car },
            { href: "/settings/sources", label: "Sources", icon: Tag },
            { href: "/settings/marketing-sources", label: "Marketing Sources", icon: Tag },
            { href: "/settings/api-keys", label: "Lead API Keys", icon: KeyRound },
          ],
        },
      ];
    case "SUB_ADMIN":
      return [
        {
          items: [
            dashboard,
            { href: "/leads", label: "All Leads", icon: List, exact: true },
            { href: "/leads/follow-ups", label: "Follow-ups", icon: CalendarClock, badge: counts.due, badgeTone: counts.overdue ? "red" : "brand" },
            { href: "/leads/upload", label: "Leads Assign", icon: Upload },
            { href: "/leads/new", label: "Add Lead", icon: Plus },
          ],
        },
      ];
    case "CAC":
      return [
        {
          items: [
            dashboard,
            { href: "/notifications", label: "Notifications", icon: Bell, badge: counts.notifications, exact: true },
            { href: "/dashboard?view=fresh", label: "Fresh Leads", icon: Inbox, view: "fresh" },
            { href: "/leads/follow-ups", label: "Follow-ups", icon: CalendarClock, badge: counts.due, badgeTone: counts.overdue ? "red" : "brand" },
            { href: "/leads", label: "All Leads", icon: List, exact: true },
            { href: "/leads/new", label: "Add Lead", icon: Plus },
          ],
        },
      ];
    case "MARKETING_AGENT":
      return [{ items: [dashboard, { href: "/leads", label: "My Leads", icon: List, exact: true }, { href: "/leads/new", label: "Add Lead", icon: Plus }] }];
    case "MARKETING_BRANCH_HEAD":
      return [{ items: [
        { href: "/marketing-head?tab=reports", label: "Reports", icon: LayoutDashboard },
        { href: "/marketing-head?tab=plan", label: "Plan", icon: CalendarClock },
      ] }];
    case "SALES_OFFICER":
      return [{ items: [
        dashboard,
        { href: "/notifications", label: "Notifications", icon: Bell, badge: counts.notifications, exact: true },
        { href: "/leads", label: "My Leads", icon: List, exact: true },
        { href: "/contacts", label: "Contacts", icon: BookUser },
      ] }];
    case "USED_CARS":
      return [{ items: [dashboard, { href: "/leads", label: "Used Car Leads", icon: Car, exact: true }] }];
    case "TEAM_LEADER":
    case "SALES_MANAGER": {
      const items: Item[] = [dashboard];
      if (role === "TEAM_LEADER") items.push({ href: "/notifications", label: "Notifications", icon: Bell, badge: counts.notifications, exact: true });
      items.push({ href: "/leads", label: "Team Leads", icon: List, exact: true });
      if (role === "SALES_MANAGER") items.push({ href: "/flags", label: "Flags", icon: Flag });
      return [{ items }];
    }
    case "VP_SALES":
      return [{ items: [dashboard, { href: "/leads", label: "All Leads", icon: List, exact: true }] }];
    case "CLUSTER_HEAD":
      return [{ items: [dashboard, { href: "/leads", label: "Cluster Leads", icon: List, exact: true }] }];
  }
}

export function Sidebar({ role, counts }: { role: Role; counts: { due: number; overdue: number; notifications: number } }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const groups = navFor(role, counts);
  // Lead detail pages (/leads/123) belong to "All Leads".
  const isActive = (item: Item) => item.view
    ? pathname === "/dashboard" && searchParams.get("view") === item.view
    : item.exact ? pathname === item.href || /^\/leads\/\d+/.test(pathname) && item.href === "/leads" : pathname.startsWith(item.href);

  return (
    <aside className="fixed inset-y-0 left-0 z-20 hidden w-60 flex-col border-r border-slate-200 bg-white md:flex">
      <div className="flex h-16 items-center gap-2.5 border-b border-slate-200 px-5">
        <Logo />
        <span className="font-semibold">Nippon CRM</span>
      </div>
      <div className="flex-1 overflow-y-auto">
        {groups.map((g, i) => (
          <nav key={i} className={`space-y-1 p-3 ${i > 0 ? "border-t border-slate-200" : ""}`}>
            {g.title && <p className="px-3 pb-1 text-xs font-medium uppercase tracking-wide text-slate-400">{g.title}</p>}
            {g.items.map((item) => {
              const active = isActive(item);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                    active ? "bg-brand-50 text-brand-700" : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  <Icon size={18} />
                  {item.label}
                  {!!item.badge && (
                    <span className={`ml-auto rounded-full px-2 py-0.5 text-xs font-semibold ${item.badgeTone === "red" ? "bg-red-600 text-white" : "bg-brand-100 text-brand-700"}`}>
                      {item.badge}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
        ))}
      </div>
    </aside>
  );
}

/** Bottom tab bar for phones. */
export function MobileNav({ role, counts }: { role: Role; counts: { due: number; overdue: number; notifications: number } }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const items = navFor(role, counts).flatMap((g) => g.items).slice(0, 5);
  return (
    <nav className="fixed inset-x-0 bottom-0 z-20 flex border-t border-slate-200 bg-white md:hidden">
      {items.map((item) => {
        const Icon = item.icon;
        const active = item.view
          ? pathname === "/dashboard" && searchParams.get("view") === item.view
          : item.exact ? pathname === item.href : pathname.startsWith(item.href);
        return (
          <Link key={item.href} href={item.href} className={`relative flex flex-1 flex-col items-center gap-0.5 py-2 text-[10px] ${active ? "text-brand-600" : "text-slate-500"}`}>
            <Icon size={20} />
            <span className="truncate">{item.label.replace("Today's ", "")}</span>
            {!!item.badge && <span className="absolute right-1/4 top-1 rounded-full bg-brand-600 px-1 text-[9px] text-white">{item.badge}</span>}
          </Link>
        );
      })}
    </nav>
  );
}
