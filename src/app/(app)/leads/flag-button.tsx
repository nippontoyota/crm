"use client";

import { useActionState, useEffect, useId, useState } from "react";
import { Flag, Check } from "lucide-react";
import { Drawer, DrawerFooter, FormError, submitKeepingValues } from "@/components/ui";
import { saveFlag } from "./flag-actions";

type Props = { leadId: number; subtitle: string; flagId?: string; blockedReason?: string };

export function FlagButton(props: Props) {
  const [open, setOpen] = useState(false);
  const [explain, setExplain] = useState(false);
  const messageId = useId();
  const label = props.flagId ? "Close flag" : "Mark flag";
  const Icon = props.flagId ? Check : Flag;
  return (
    <div className="space-y-1">
      <button type="button" aria-disabled={!!props.blockedReason}
        aria-describedby={props.blockedReason && explain ? messageId : undefined}
        onClick={() => props.blockedReason ? setExplain(true) : setOpen(true)}
        className="btn-secondary shrink-0 text-sm aria-disabled:cursor-help aria-disabled:text-slate-500">
        <Icon size={16} /> {label}
      </button>
      {explain && props.blockedReason && (
        <p id={messageId} role="status" className="text-xs text-slate-600">{props.blockedReason}</p>
      )}
      {open && !props.blockedReason && <FlagForm {...props} label={label} onClose={() => setOpen(false)} />}
    </div>
  );
}

function FlagForm({ leadId, flagId, subtitle, label, onClose }: Props & { label: string; onClose: () => void }) {
  const [state, action, pending] = useActionState(saveFlag.bind(null, leadId, flagId ?? null), undefined);
  const id = useId();
  useEffect(() => { if (state?.ok) onClose(); }, [state, onClose]);
  return (
    <Drawer title={label} subtitle={subtitle} onClose={onClose}>
      <form onSubmit={submitKeepingValues(action)} className="flex flex-1 flex-col">
        <div className="flex-1 space-y-3 p-6">
          <label className="block text-sm font-medium" htmlFor={id}>
            {flagId ? "Closing remark" : "Remark"} <span className="text-red-700">*</span>
          </label>
          <textarea id={id} name="remark" className="input" rows={5} maxLength={1000} required
            placeholder={flagId ? "How was this resolved?" : "What should the Sales Manager review?"} />
          <FormError message={state?.error} />
        </div>
        <DrawerFooter onCancel={onClose} pending={pending} submitLabel={flagId ? "Close flag" : "Submit flag"} />
      </form>
    </Drawer>
  );
}
