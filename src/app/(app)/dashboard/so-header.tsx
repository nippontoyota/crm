import Link from "next/link";
import { FilterLink } from "../leads/filter-link";
import type { Counts } from "@/lib/lead-counts";
import type { View } from "@/lib/so-views";
import {
  AlertCircle, CalendarClock, CircleCheckBig, Clock, List, Plus, ShoppingBag, Star, Truck, User, XCircle, type LucideIcon,
} from "lucide-react";

export function SoHeader({ name, view, counts }: { name: string; view: View; counts: Counts }) {
  const { total, fresh, followUp, dueToday, overdue, booked, bookedMonth, retailed, retailedMonth,
    lost, allInRange, bookedInRange, retailedInRange } = counts;
  const kpis: { label: string; value: number; hint: string; icon: LucideIcon; view: View; allTime?: boolean }[] = [
    { label: "Total Assigned", value: total, hint: "All leads assigned to you", icon: User, view: "all", allTime: true },
    { label: "Follow-up", value: followUp, hint: "Awaiting follow-up", icon: Clock, view: "followups" },
    { label: "MTD Booked", value: bookedMonth, hint: `Open bookings: ${booked}`, icon: ShoppingBag, view: "booked" },
    { label: "Retailed", value: retailed, hint: `${retailedMonth} retailed this month`, icon: Truck, view: "retailed", allTime: true },
    { label: "Lost", value: lost, hint: "Unsuccessful leads", icon: AlertCircle, view: "lost" },
  ];

  const sections: { view: View; label: string; icon: LucideIcon; count: number; alert?: boolean }[] = [
    { view: "fresh", label: "Fresh Leads", icon: Star, count: fresh },
    { view: "followups", label: "Today's Follow-ups", icon: CalendarClock, count: dueToday + overdue, alert: overdue > 0 },
    { view: "all", label: "All Leads", icon: List, count: allInRange },
    { view: "booked", label: "Booked", icon: CircleCheckBig, count: bookedInRange },
    { view: "retailed", label: "Retailed", icon: Truck, count: retailedInRange },
    { view: "lost", label: "Lost", icon: XCircle, count: lost },
  ];

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-500">
          Welcome, <span className="font-medium text-slate-800">{name}</span>
        </p>
        <Link prefetch={false} href="/dashboard?view=add" className="btn-primary">
          <Plus size={16} /> Add Lead
        </Link>
      </div>

      {/* KPI cards */}
      <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <FilterLink
              key={k.label}
              href={`/dashboard?view=${k.view}${k.allTime ? "&from=&to=" : ""}`}
              scroll={false}
              className="card flex items-start justify-between gap-3 p-4 transition-shadow hover:shadow-md"
            >
              <div className="min-w-0">
                <p className="text-sm text-slate-500">{k.label}</p>
                <p className="mt-1 text-3xl font-semibold leading-none">{k.value}</p>
                <p className="mt-2 truncate text-xs text-slate-500">{k.hint}</p>
              </div>
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-600">
                <Icon size={20} />
              </span>
            </FilterLink>
          );
        })}
      </div>

      {/* Section bar */}
      <nav className="card mt-4 grid grid-cols-3 gap-1 p-1.5 sm:grid-cols-6">
        {sections.map((s) => {
          const Icon = s.icon;
          const active = view === s.view;
          return (
            <FilterLink
              key={s.view}
              href={`/dashboard?view=${s.view}`}
              scroll={false}
              className={`flex flex-col items-center gap-1 rounded-lg px-2 py-2.5 text-center text-sm font-medium transition ${
                active ? "bg-brand-600 text-white" : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              <Icon size={16} />
              <span className="leading-tight">{s.label}</span>
              <span
                className={`rounded-full px-2 text-xs font-semibold ${
                  s.alert ? "bg-red-600 text-white" : active ? "bg-white/25 text-white" : "bg-brand-100 text-brand-700"
                }`}
              >
                {s.count}
              </span>
            </FilterLink>
          );
        })}
      </nav>
    </>
  );
}
