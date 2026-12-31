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

      {/* KPI cards — horizontal scroll on mobile so no card is stranded alone, grid on >= md. */}
      <div className="-mx-4 mt-4 flex gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:none] md:mx-0 md:grid md:grid-cols-3 md:overflow-visible md:px-0 md:pb-0 xl:grid-cols-5">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <FilterLink
              key={k.label}
              href={`/dashboard?view=${k.view}${k.allTime ? "&from=&to=" : ""}`}
              scroll={false}
              className="card flex min-w-[160px] shrink-0 items-start justify-between gap-3 p-3 transition-shadow hover:shadow-md md:min-w-0 md:p-4"
            >
              <div className="min-w-0">
                <p className="text-xs text-slate-500 md:text-sm">{k.label}</p>
                <p className="mt-1 text-2xl font-semibold leading-none md:text-3xl">{k.value}</p>
                <p className="mt-1.5 truncate text-[11px] text-slate-500 md:mt-2 md:text-xs">{k.hint}</p>
              </div>
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-600 md:h-10 md:w-10">
                <Icon size={18} />
              </span>
            </FilterLink>
          );
        })}
      </div>

      {/* Section bar — tighter on mobile; label fits under the icon. */}
      <nav className="card mt-4 grid grid-cols-3 gap-1 p-1 sm:grid-cols-6 sm:p-1.5">
        {sections.map((s) => {
          const Icon = s.icon;
          const active = view === s.view;
          return (
            <FilterLink
              key={s.view}
              href={`/dashboard?view=${s.view}`}
              scroll={false}
              className={`flex flex-col items-center gap-0.5 rounded-lg px-1 py-2 text-center text-xs font-medium transition sm:gap-1 sm:px-2 sm:py-2.5 sm:text-sm ${
                active ? "bg-brand-600 text-white" : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              <Icon size={16} />
              <span className="leading-tight">{s.label}</span>
              <span
                className={`rounded-full px-2 text-[11px] font-semibold sm:text-xs ${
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
