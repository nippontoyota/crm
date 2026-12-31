"use client";

import { useRouter } from "next/navigation";
import Form from "next/form";
import { Search } from "lucide-react";
import { LEAD_SOURCES, LEAD_CATEGORIES, LEGACY_TELE_IN_SUB_SOURCES, TELE_IN_SUB_SOURCES } from "@/lib/lead-options";
import { PAGE_SIZE, listUrl } from "@/lib/lead-list";
import type { DateRange } from "@/lib/dates";
import type { LeadsSearchParams } from "./leads-view";
import { LeadsTable, type LeadRowData } from "./leads-table";
import { FilterLink as Link, useLocalFilters } from "./filter-link";

type Props = {
  path: string; params: LeadsSearchParams; rows: LeadRowData[]; total: number; page: number;
  statusLabels: Record<string, string>; showStatusFilter: boolean; range?: DateRange; dateLabel?: string;
  isAdmin?: boolean; isAgent?: boolean; cacs?: { id: string; name: string }[];
  emptyTitle: string; emptyDescription?: string; className?: string;
  cacCounts?: Record<"qualified" | "pending" | "overdue" | "upcoming", number>;
  visibleTabs?: { label: string; value: string; count: number }[];
  followUpPeriods?: { label: string; value: string }[];
  showTestDriveFilter?: boolean;
};

export function LeadsPanel({ path, params, rows, total, page, statusLabels, showStatusFilter, range,
  dateLabel, isAdmin = false, isAgent = false, cacs = [], emptyTitle, emptyDescription, className = "", visibleTabs, cacCounts, followUpPeriods, showTestDriveFilter = false }: Props) {
  const router = useRouter();
  const local = useLocalFilters();
  const qs = (patch: Record<string, string | undefined>) => listUrl(path, params, patch);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className={`card ${className}`}>
      {cacCounts && (
        <>
          <nav aria-label="Follow-up type" className="grid grid-cols-2 border-b border-slate-200 sm:flex sm:gap-6 sm:px-4">
            {(["qualified", "pending"] as const).map(type => (
              <Link key={type} scroll={false} href={qs({ due: type, page: undefined })}
                aria-current={params.due === type ? "page" : undefined}
                className={`-mb-px flex items-center justify-center gap-2 border-b-2 px-2 py-3 text-center text-sm font-semibold ${params.due === type
                  ? "border-brand-600 text-brand-700" : "border-transparent text-slate-500 hover:text-slate-900"}`}>
                {type === "qualified" ? "Today’s qualified follow-ups" : "Today’s pending follow-ups"}
                <span className="tabular-nums">{cacCounts[type]}</span>
              </Link>
            ))}
          </nav>
          <fieldset key={`cac-follow-up-periods-${qs({})}`} className="flex flex-wrap items-center gap-x-6 gap-y-1 px-4 pt-3 text-sm"
            onChange={event => {
              const checked = event.currentTarget.querySelectorAll<HTMLInputElement>("input:checked");
              const period = checked.length === 2 ? "both" : checked[0]?.value;
              router.push(qs({ period, page: undefined }), { scroll: false });
            }}>
            <legend className="sr-only">Follow-up dates</legend>
            {(["overdue", "upcoming"] as const).map(period => (
              <label key={period} className="flex cursor-pointer items-center gap-2 py-1 font-medium">
                <input type="checkbox" value={period} className="size-4 accent-red-600"
                  defaultChecked={params.period === period || params.period === "both"} />
                {period === "overdue" ? "Overdue" : "Upcoming"}
                <span className="tabular-nums text-slate-500">{cacCounts[period]}</span>
              </label>
            ))}
          </fieldset>
        </>
      )}
      {visibleTabs && (
        <div className="flex flex-wrap gap-x-1 gap-y-3 border-b border-slate-200 px-3 pt-3">
          {visibleTabs.map((t) => {
            const active = (params.due ?? "") === t.value;
            return (
              <Link
                key={t.value}
                aria-current={active ? "page" : undefined}
                href={qs({ due: t.value || undefined, page: undefined })}
                className={`-mb-px border-b-2 px-2 pb-2.5 text-sm font-medium ${active ? "border-brand-600 text-brand-700" : "border-transparent text-slate-500 hover:text-slate-800"}`}
              >
                {t.label}
                <span className={`ml-2 rounded-full px-1.5 py-0.5 text-xs ${active ? "bg-brand-100" : "bg-slate-100"}`}>{t.count}</span>
              </Link>
            );
          })}
        </div>
      )}
      {followUpPeriods && (
        <fieldset key={`admin-follow-up-periods-${qs({})}`} className="flex flex-wrap items-center gap-x-6 gap-y-1 border-b border-slate-200 px-4 py-3 text-sm"
          onChange={event => {
            const selected = [...event.currentTarget.querySelectorAll<HTMLInputElement>("input:checked")].map(input => input.value);
            router.push(qs({ period: selected.length ? selected.join(",") : undefined, page: undefined }), { scroll: false });
          }}>
          <legend className="sr-only">Follow-up filters</legend>
          {followUpPeriods.map(period => (
            <label key={period.value} className="flex cursor-pointer items-center gap-2 py-1 font-medium">
              <input type="checkbox" value={period.value} className="size-4 accent-red-600"
                defaultChecked={(params.period ?? "").split(",").includes(period.value)} />
              {period.label}
            </label>
          ))}
        </fieldset>
      )}
      <Form action={path} prefetch={false} onSubmit={local ? event => {
        event.preventDefault();
        const values = new URLSearchParams();
        new FormData(event.currentTarget).forEach((value, key) => values.set(key, String(value)));
        window.history.pushState(null, "", path + "?" + values);
      } : undefined} key={`lead-filters-${qs({})}`} className="flex flex-wrap items-center gap-2 border-b border-slate-200 p-3 sm:gap-3 sm:p-4">
        {params.view && <input type="hidden" name="view" value={params.view} />}
        {(cacCounts || followUpPeriods) && params.period && <input type="hidden" name="period" value={params.period} />}
        {params.due && <input type="hidden" name="due" value={params.due} />}
        <div className="relative min-w-56 flex-1">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input name="q" defaultValue={params.q} placeholder="Search name, phone or lead no." className="input pl-9" />
        </div>
        {/* Marketing Agents only search; their KPI cards cover the rest. */}
        {!isAgent && showStatusFilter && (
          <select name="status" defaultValue={params.status ?? ""} className="input w-auto">
            <option value="">All statuses</option>
            {Object.entries(statusLabels).map(([v, l]) => (
              <option key={v} value={v}>{l}</option>
            ))}
            <option value="USED_CAR">Used car</option>
          </select>
        )}
        {!isAgent && (
          <>
            <select name="source" defaultValue={params.source ?? ""} className="input w-auto">
              <option value="">All sources</option>
              <optgroup label="Lead source">
                <option value="Tele-in">Tele-in</option>
                <option value="CAC TeleOut">CAC TeleOut</option>
              </optgroup>
              <optgroup label="Tele-in sub-source">
                {TELE_IN_SUB_SOURCES.map(source => <option key={source} value={`subsource:${source}`}>{source}</option>)}
              </optgroup>
              <optgroup label="Other sources">
                {LEAD_SOURCES.filter(source => !["Tele-in", "CAC TeleOut"].includes(source) && !LEGACY_TELE_IN_SUB_SOURCES[source.toLocaleLowerCase("en-US")]).map(source => <option key={source} value={source}>{source}</option>)}
              </optgroup>
            </select>
            <select name="category" defaultValue={params.category ?? ""} className="input w-auto">
              <option value="">Hot / Warm / Cold</option>
              {LEAD_CATEGORIES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
            {showTestDriveFilter && (
              <select name="td" defaultValue={params.td ?? ""} className="input w-auto">
                <option value="">Test drive · any</option>
                <option value="yes">Test drive · Given</option>
                <option value="no">Test drive · Not given</option>
              </select>
            )}
          </>
        )}
        {range && (
          // Keyed so the inputs follow the URL when a quick link changes the dates.
          <div key={`${range.from}_${range.to}`} className="flex flex-wrap items-center gap-2 text-sm text-slate-500">
            <label className="flex items-center gap-2">
              From <input type="date" name="from" defaultValue={range.from} className="input w-auto" />
            </label>
            <label className="flex items-center gap-2">
              To <input type="date" name="to" defaultValue={range.to} className="input w-auto" />
            </label>
          </div>
        )}
        {isAdmin && (
          <select name="cac" defaultValue={params.cac ?? ""} className="input w-auto">
            <option value="">All CAC</option>
            <option value="none">Unassigned</option>
            {cacs.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        )}
        <button className="btn-secondary">Apply</button>
        {range && (
          <>
            <Link href={qs({ from: undefined, to: undefined, page: undefined })} scroll={false} className="text-sm text-slate-500 hover:text-slate-800">MTD</Link>
            <Link href={qs({ from: "", to: "", page: undefined })} scroll={false} className="text-sm text-slate-500 hover:text-slate-800">All time</Link>
          </>
        )}
        {(params.q || params.status || params.source || params.category || params.cac || params.td) && (
          <Link href={qs({ q: undefined, status: undefined, source: undefined, category: undefined, cac: undefined, td: undefined, page: undefined })} className="text-sm text-slate-500 hover:text-slate-800">
            Clear
          </Link>
        )}
      </Form>

      <LeadsTable groupDates={!!cacCounts} rows={rows} showCac={isAdmin} selectable={isAdmin && path !== "/leads"} cacs={cacs} emptyTitle={emptyTitle} emptyDescription={emptyDescription} dateLabel={dateLabel} />

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 px-4 py-3 text-xs text-slate-500">
        <span>
          {total === 0 ? "0 leads" : `${(page - 1) * PAGE_SIZE + 1}–${Math.min(page * PAGE_SIZE, total)} of ${total} leads`}
        </span>
        {pages > 1 && (
          <div className="flex items-center gap-2">
            <span className="tabular-nums">Page {page} of {pages}</span>
            {page > 1 && <Link href={qs({ page: String(page - 1) })} className="btn-secondary px-3 py-1 text-xs">Previous</Link>}
            {page < pages && <Link href={qs({ page: String(page + 1) })} className="btn-secondary px-3 py-1 text-xs">Next</Link>}
          </div>
        )}
      </div>
    </div>
  );
}
