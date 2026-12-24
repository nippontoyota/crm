import Link from "next/link";
import { Flag } from "lucide-react";
import type { LeadFlag } from "@prisma/client";
import { formatDateTime } from "@/lib/dates";
import { leadNo } from "@/lib/lead-options";
import { ROLE_LABELS } from "@/lib/roles";
import { FlagButton } from "./flag-button";

type Entry = Pick<LeadFlag, "id" | "leadId" | "openedByName" | "openedAt" | "remark" | "closedAt">
  & Partial<Pick<LeadFlag, "closedByName" | "closedByRole" | "resolution">>
  & { lead?: { name: string } };

type LogProps = { flags: Entry[]; canClose: boolean; leadName?: string };

export function FlagRows({ flags, canClose, leadName }: LogProps) {
  function row(f: Entry) {
    const label = `${leadNo(f.leadId)} · ${f.lead?.name ?? leadName}`;
    return (
      <li key={f.id} className="flex flex-wrap items-start justify-between gap-3 py-3 text-sm">
        <div className="min-w-0 flex-1 space-y-1 wrap-anywhere">
          {f.lead && <Link className="font-medium hover:underline" href={`/leads/${f.leadId}`}>{label}</Link>}
          <p className="text-xs text-slate-600">Raised by {f.openedByName} · {formatDateTime(f.openedAt)}</p>
          <p className="whitespace-pre-wrap">{f.remark}</p>
          {!canClose && !f.closedAt && <p className="text-xs text-slate-600" role="status">Flag submitted to the Sales Manager</p>}
          {canClose && f.closedAt && (
            <div className="mt-2 border-l-2 border-emerald-600 pl-3">
              <p className="text-xs text-slate-600">Closed by {f.closedByName} {f.closedByRole && `(${ROLE_LABELS[f.closedByRole]})`} · {formatDateTime(f.closedAt)}</p>
              <p className="whitespace-pre-wrap">{f.resolution}</p>
            </div>
          )}
        </div>
        {!f.closedAt && canClose && <FlagButton leadId={f.leadId} flagId={f.id} subtitle={label} />}
      </li>
    );
  }
  return <ul className="divide-y divide-slate-100">{flags.map(row)}</ul>;
}

export function FlagLog({ flags, canClose, leadName }: LogProps) {
  const open = flags.filter(f => !f.closedAt);
  const closed = flags.filter(f => f.closedAt);
  return (
    <section className={leadName ? "border-t border-slate-200 pt-3" : "card mt-6 px-4 py-3"}>
      <h2 className="flex items-center gap-2 text-sm font-semibold">
        <Flag size={16} className={open.length ? "text-brand-600" : "text-slate-500"} />
        Flag log <span className="text-xs font-medium text-slate-600">{open.length} open</span>
      </h2>
      {open.length > 0 && <FlagRows flags={open} canClose={canClose} leadName={leadName} />}
      {closed.length > 0 && (
        <details className="mt-2 text-sm">
          <summary className="cursor-pointer text-slate-600">Closed flags ({closed.length})</summary>
          <FlagRows flags={closed} canClose={canClose} leadName={leadName} />
        </details>
      )}
    </section>
  );
}
