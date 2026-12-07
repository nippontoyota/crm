"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { createContext, useContext, useState } from "react";
import { ChevronRight } from "lucide-react";
import { Drawer } from "@/components/ui";

export type DrillLead = {
  id: number; no: string; name: string; phone: string; stage: string; stageBadge: string;
  salesOfficer: string; model: string | null; testDrive: boolean;
};

const LeadsContext = createContext<Record<number, DrillLead>>({});

/** Holds the details of every lead behind the report numbers, sent once for the whole page. */
export function DrillProvider({ leads, children }: { leads: Record<number, DrillLead>; children: React.ReactNode }) {
  return <LeadsContext.Provider value={leads}>{children}</LeadsContext.Provider>;
}

/**
 * A report number that opens the leads behind it. One lead opens straight away;
 * several show a list to pick from. The lead page has its details, remarks and history.
 */
export function LeadCount({ ids, title, className = "" }: { ids: number[]; title: string; className?: string }) {
  const leads = useContext(LeadsContext);
  const router = useRouter();
  const [open, setOpen] = useState(false);

  if (ids.length === 0) return <span className={`text-slate-400 ${className}`}>0</span>;

  return (
    <>
      <button
        type="button"
        onClick={() => (ids.length === 1 ? router.push(`/leads/${ids[0]}`) : setOpen(true))}
        className={`cursor-pointer rounded px-1.5 py-0.5 font-medium text-brand-700 underline decoration-brand-200 underline-offset-4 hover:bg-brand-50 hover:decoration-brand-600 ${className}`}
        title={ids.length === 1 ? "Open this lead" : `Show these ${ids.length} leads`}
      >
        {ids.length}
      </button>
      {open && (
        <Drawer title={title} subtitle={`${ids.length} leads · pick one to see its details and history`} onClose={() => setOpen(false)} wide>
          <ul className="flex-1 divide-y divide-slate-100 overflow-y-auto">
            {ids.map((id) => {
              const l = leads[id];
              if (!l) return null;
              return (
                <li key={id}>
                  <Link href={`/leads/${id}`} className="flex items-center gap-4 px-6 py-3 hover:bg-slate-50">
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-slate-900">
                        {l.name} <span className="ml-1 text-xs font-normal text-slate-400">{l.no}</span>
                      </p>
                      <p className="truncate text-sm text-slate-500">
                        {l.phone} · {l.salesOfficer}{l.model ? ` · ${l.model}` : ""}
                      </p>
                    </div>
                    {l.testDrive && <span className="text-xs text-emerald-700">✓ TD</span>}
                    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${l.stageBadge}`}>{l.stage}</span>
                    <ChevronRight size={16} className="shrink-0 text-slate-400" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </Drawer>
      )}
    </>
  );
}
