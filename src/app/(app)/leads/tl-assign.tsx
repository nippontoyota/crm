"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, UserRoundCheck } from "lucide-react";
import { Toast } from "@/components/ui";
import { assignSalesOfficer } from "./actions";

/** Team Leader picks one of their Sales Officers for a lead CAC qualified to them. */
export function TlAssignSo({
  leadId, officers, currentId, compact,
}: { leadId: number; officers: { id: string; name: string }[]; currentId?: string | null; compact?: boolean }) {
  const [to, setTo] = useState(currentId ?? "");
  const [toast, setToast] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();

  const submit = () =>
    start(async () => {
      const r = await assignSalesOfficer(leadId, to);
      setToast(r.message);
      if (r.ok) router.refresh();
    });

  if (officers.length === 0) {
    return <p className="text-sm text-amber-700">No active Sales Officers under you yet. Ask the admin to add some.</p>;
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      <select value={to} onChange={(e) => setTo(e.target.value)} className={`input w-auto ${compact ? "py-1.5" : ""}`} aria-label="Hand over to Sales Officer">
        <option value="">{currentId ? "Change Sales Officer…" : "Hand to Sales Officer…"}</option>
        {officers.map((o) => (
          <option key={o.id} value={o.id}>{o.name}</option>
        ))}
      </select>
      <button onClick={submit} disabled={!to || to === currentId || pending} className="btn-primary py-1.5">
        {pending ? <Loader2 size={16} className="animate-spin" /> : <UserRoundCheck size={16} />}
        {currentId ? "Reassign" : "Hand over"}
      </button>
      {toast && <Toast message={toast} onDone={() => setToast(null)} />}
    </div>
  );
}
