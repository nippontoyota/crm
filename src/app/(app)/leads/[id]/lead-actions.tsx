"use client";

import { useActionState, useEffect, useState } from "react";
import { UsedCarButton, UsedCarDrawer } from "./used-car-button";
import { CheckCircle2, Clock, XCircle } from "lucide-react";
import { ChoiceGroup, Drawer, DrawerFooter, Field, FormError, Toast, submitKeepingValues, type FormState } from "@/components/ui";
import { LOST_DETAIL_PROMPT, LOST_REASONS, PENDING_REASONS } from "@/lib/lead-options";
import type { QualifiedOptions } from "@/lib/lead-form-options";
import { markLost, markPending, markQualified } from "../actions";
import { QualifiedFields, type QualifiedDefaults } from "../qualified-fields";

type Kind = "qualified" | "pending" | "lost" | "used-car";

function useDone(state: FormState, onDone: (m?: string) => void) {
  useEffect(() => {
    if (state?.ok) onDone(state.message);
  }, [state, onDone]);
}

function QualifiedForm({ leadId, options, defaults, today, onDone }: {
  leadId: number; options: QualifiedOptions; defaults: QualifiedDefaults; today: string; onDone: (m?: string) => void;
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(markQualified, undefined);
  useDone(state, onDone);
  const hasErrors = !!state?.fieldErrors && Object.keys(state.fieldErrors).length > 0;
  return (
    <form onSubmit={submitKeepingValues(action)} className="flex flex-1 flex-col overflow-hidden">
      <div className="flex-1 space-y-5 overflow-y-auto p-6">
        <input type="hidden" name="leadId" value={leadId} />
        <FormError message={state?.error ?? (hasErrors ? "Please fill in the highlighted fields." : undefined)} />
        <QualifiedFields options={options} errors={state?.fieldErrors} defaults={defaults} today={today} />
      </div>
      <DrawerFooter onCancel={() => onDone()} pending={pending} submitLabel="Save as Qualified" />
    </form>
  );
}

function PendingForm({ leadId, today, submitLabel, onDone }: { leadId: number; today: string; submitLabel: string; onDone: (m?: string) => void }) {
  const [state, action, pending] = useActionState<FormState, FormData>(markPending, undefined);
  useDone(state, onDone);
  const fe = state?.fieldErrors ?? {};
  return (
    <form onSubmit={submitKeepingValues(action)} className="flex flex-1 flex-col">
      <div className="flex-1 space-y-5 overflow-y-auto p-6">
        <input type="hidden" name="leadId" value={leadId} />
        <FormError message={state?.error} />
        <Field label="Reason" name="reason" error={fe.reason} required>
          <ChoiceGroup name="reason" options={PENDING_REASONS} columns={2} />
        </Field>
        <Field label="Remarks" name="remarks" error={fe.remarks}>
          <textarea id="remarks" name="remarks" rows={4} className="input" />
        </Field>
        <Field label="Next follow-up date" name="nextFollowUp" error={fe.nextFollowUp} required>
          <input id="nextFollowUp" name="nextFollowUp" type="date" min={today} className="input" />
        </Field>
      </div>
      <DrawerFooter onCancel={() => onDone()} pending={pending} submitLabel={submitLabel} />
    </form>
  );
}

function LostForm({ leadId, onDone }: { leadId: number; onDone: (m?: string) => void }) {
  const [state, action, pending] = useActionState<FormState, FormData>(markLost, undefined);
  const [reason, setReason] = useState("");
  useDone(state, onDone);
  const fe = state?.fieldErrors ?? {};
  const prompt = LOST_DETAIL_PROMPT[reason as keyof typeof LOST_DETAIL_PROMPT];
  return (
    <form onSubmit={submitKeepingValues(action)} className="flex flex-1 flex-col">
      <div className="flex-1 space-y-5 overflow-y-auto p-6">
        <input type="hidden" name="leadId" value={leadId} />
        <FormError message={state?.error} />
        <Field label="Reason" name="reason" error={fe.reason} required>
          <ChoiceGroup name="reason" options={LOST_REASONS} value={reason} onChange={setReason} columns={2} />
        </Field>
        {prompt && (
          <Field label={prompt} name="detail" error={fe.detail} required>
            <input id="detail" name="detail" className="input" placeholder={reason === "Lost to competition" ? "e.g. Hyundai Creta" : "Dealer name"} />
          </Field>
        )}
        <Field label="Remarks" name="remarks" error={fe.remarks}>
          <textarea id="remarks" name="remarks" rows={4} className="input" />
        </Field>
      </div>
      <DrawerFooter onCancel={() => onDone()} pending={pending} submitLabel="Save as Lost" />
    </form>
  );
}

export function LeadActions({
  leadId, leadName, options, defaults, today, showQualified = true,
}: { leadId: number; leadName: string; options: QualifiedOptions; defaults: QualifiedDefaults; today: string; showQualified?: boolean }) {
  const [open, setOpen] = useState<Kind | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const done = (m?: string) => {
    setOpen(null);
    if (m) {
      setToast(m);
    }
  };

  return (
    <>
      <div className={`grid gap-2 @min-[60rem]:justify-self-end ${showQualified
        ? "grid-cols-2 @min-[30rem]:grid-cols-4"
        : "grid-cols-2 @min-[23rem]:grid-cols-3 @max-[23rem]:[&>button:last-child]:col-span-full"}`}>
        {showQualified && (
          <button onClick={() => setOpen("qualified")} className="lead-action cursor-pointer bg-emerald-700 text-white hover:bg-emerald-800">
            <CheckCircle2 size={16} /> Qualified
          </button>
        )}
        <button onClick={() => setOpen("pending")} className="lead-action cursor-pointer bg-amber-100 text-amber-900 hover:bg-amber-200">
          <Clock size={16} /> Pending
        </button>
        <button onClick={() => setOpen("lost")} className="lead-action cursor-pointer border border-slate-300 bg-white text-red-700 hover:bg-red-50">
          <XCircle size={16} /> Lost
        </button>
        <UsedCarButton onClick={() => setOpen("used-car")} />
      </div>
      {open === "qualified" && (
        <Drawer title="Mark as Qualified" subtitle={leadName} onClose={() => setOpen(null)} wide>
          <QualifiedForm leadId={leadId} options={options} defaults={defaults} today={today} onDone={done} />
        </Drawer>
      )}
      {open === "pending" && (
        <Drawer title={showQualified ? "Mark as Pending" : "Pending follow-up (stays Qualified)"} subtitle={leadName} onClose={() => setOpen(null)}>
          <PendingForm leadId={leadId} today={today} submitLabel={showQualified ? "Save as Pending" : "Save follow-up"} onDone={done} />
        </Drawer>
      )}
      {open === "lost" && (
        <Drawer title="Mark as Lost" subtitle={leadName} onClose={() => setOpen(null)}>
          <LostForm leadId={leadId} onDone={done} />
        </Drawer>
      )}
      {open === "used-car" && (
        <UsedCarDrawer leadId={leadId} leadName={leadName} options={options} defaults={defaults} today={today} onDone={done} />
      )}
      {toast && <Toast message={toast} onDone={() => setToast(null)} />}
    </>
  );
}
