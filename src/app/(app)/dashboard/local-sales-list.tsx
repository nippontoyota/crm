"use client";

import { useEffect, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { SO_STATUS_LABELS } from "@/lib/lead-options";
import { filterSales, type SalesLead } from "@/lib/sales-list";
import { LocalFilters } from "../leads/filter-link";
import { LeadsPanel } from "../leads/leads-panel";
import { SoHeader } from "./so-header";

export function LocalSalesList({ leads, name, day, loadedAt }: {
  leads: SalesLead[]; name: string; day: string; loadedAt: number;
}) {
  const search = useSearchParams();
  const router = useRouter();
  const lastRefresh = useRef(loadedAt);
  // Recheck stale snapshots on interaction or return, without polling an idle dashboard.
  useEffect(() => {
    function refreshIfStale() {
      if (Date.now() - lastRefresh.current < 60000) return;
      lastRefresh.current = Date.now();
      router.refresh();
    }
    refreshIfStale();
    window.addEventListener("focus", refreshIfStale);
    return () => window.removeEventListener("focus", refreshIfStale);
  }, [router, search]);

  const params = Object.fromEntries(search);
  const { view, rows, counts, total, page, range, dateFilter } = filterSales(leads, name, day, params);
  const visibleTabs = view === "followups" ? [
    { label: "All due", value: "", count: counts.dueToday + counts.overdue },
    { label: "Today", value: "today", count: counts.dueToday },
    { label: "Overdue", value: "overdue", count: counts.overdue },
  ] : undefined;
  return (
    <LocalFilters.Provider value>
      <SoHeader name={name} view={view} counts={counts} />
      <LeadsPanel path="/dashboard" className="mt-4" params={{ ...params, view }}
        rows={rows} page={page} total={total} range={range} dateLabel={view === "fresh" ? "Assigned on" : dateFilter?.label}
        showStatusFilter={view === "all"} statusLabels={SO_STATUS_LABELS} visibleTabs={visibleTabs}
        emptyTitle="No leads found" emptyDescription="Try another section or clear your filters." />
    </LocalFilters.Provider>
  );
}
