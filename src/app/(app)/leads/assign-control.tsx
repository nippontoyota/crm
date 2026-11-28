"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, UserRoundCheck } from "lucide-react";
import { Toast } from "@/components/ui";
import { assignLeads } from "./actions";

/** Admin control: assign one or more leads to a CAC, or share them by round robin. */
export function AssignControl({
  leadIds, cacs, compact, onAssigned,
}: { leadIds: number[]; cacs: { id: string; name: string }[]; compact?: boolean; onAssigned?: () => void }) {
  const [to, setTo] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();

  const submit = () =>
    start(async () => {
      const res = await assignLeads(leadIds, to);
      setToast(res.message);
      if (res.ok) {
        setTo("");
        onAssigned?.();
        router.refresh();
      }
    });

  return (
    <div className="flex flex-wrap items-center gap-2">
      <select value={to} onChange={(e) => setTo(e.target.value)} className={`input w-auto ${compact ? "py-1.5" : ""}`} aria-label="Assign to">
        <option value="">{compact ? "Reassign to…" : "Assign to…"}</option>
        <option value="round_robin">Round robin (all CAC)</option>
        {cacs.map((c) => (
          <option key={c.id} value={c.id}>{c.name}</option>
        ))}
      </select>
      <button onClick={submit} disabled={!to || pending || leadIds.length === 0} className="btn-primary py-1.5">
        {pending ? <Loader2 size={16} className="animate-spin" /> : <UserRoundCheck size={16} />}
        Assign{leadIds.length > 1 ? ` ${leadIds.length}` : ""}
      </button>
      {toast && <Toast message={toast} onDone={() => setToast(null)} />}
    </div>
  );
}
