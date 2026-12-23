"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CalendarClock, CheckCircle2, Circle, Loader2, ShoppingBag, Truck, UploadCloud, XCircle } from "lucide-react";
import { ChoiceGroup, Drawer, DrawerFooter, Field, FormError, Toast, submitKeepingValues, type FormState } from "@/components/ui";
import { SO_FOLLOW_UP_REASONS, SO_LOST_DETAIL_PROMPT, SO_LOST_REASONS } from "@/lib/lead-options";
import { markBooked, markRetailed, requestIcropPush, soFollowUp, soLost, toggleTestDrive } from "../so-actions";

type Kind = "followup" | "lost" | "booked" | "retailed";

function useDone(state: FormState, onDone: (m?: string) => void) {
  useEffect(() => {
    if (state?.ok) onDone(state.message);
  }, [state, onDone]);
}

function FollowUpForm({ leadId, today, onDone }: { leadId: number; today: string; onDone: (m?: string) => void }) {
  const [state, action, pending] = useActionState<FormState, FormData>(soFollowUp, undefined);
  useDone(state, onDone);
  const fe = state?.fieldErrors ?? {};
  return (
    <form onSubmit={submitKeepingValues(action)} className="flex flex-1 flex-col overflow-hidden">
      <div className="flex-1 space-y-5 overflow-y-auto p-6">
        <input type="hidden" name="leadId" value={leadId} />
        <FormError message={state?.error} />
        <Field label="Reason" name="reason" error={fe.reason} required>
          <ChoiceGroup name="reason" options={SO_FOLLOW_UP_REASONS} columns={2} />
        </Field>
        <Field label="Remarks" name="remarks" error={fe.remarks} required>
          <textarea id="remarks" name="remarks" rows={3} className="input" />
        </Field>
        <Field label="Next follow-up date" name="nextFollowUp" error={fe.nextFollowUp} required>
          <input id="nextFollowUp" name="nextFollowUp" type="date" min={today} className="input" />
        </Field>
      </div>
      <DrawerFooter onCancel={() => onDone()} pending={pending} submitLabel="Save Follow-up" />
    </form>
  );
}

function LostForm({ leadId, onDone }: { leadId: number; onDone: (m?: string) => void }) {
  const [state, action, pending] = useActionState<FormState, FormData>(soLost, undefined);
  const [reason, setReason] = useState("");
  useDone(state, onDone);
  const fe = state?.fieldErrors ?? {};
  const prompt = SO_LOST_DETAIL_PROMPT[reason as keyof typeof SO_LOST_DETAIL_PROMPT];
  return (
    <form onSubmit={submitKeepingValues(action)} className="flex flex-1 flex-col overflow-hidden">
      <div className="flex-1 space-y-5 overflow-y-auto p-6">
        <input type="hidden" name="leadId" value={leadId} />
        <FormError message={state?.error} />
        <Field label="Reason" name="reason" error={fe.reason} required>
          <ChoiceGroup name="reason" options={SO_LOST_REASONS} value={reason} onChange={setReason} columns={2} />
        </Field>
        {prompt && (
          <Field label={prompt} name="detail" error={fe.detail} required>
            <input id="detail" name="detail" className="input" placeholder={reason === "Lost to Competition" ? "e.g. Hyundai Creta" : "Dealer name"} />
          </Field>
        )}
        <Field label="Remarks" name="remarks" error={fe.remarks} required>
          <textarea id="remarks" name="remarks" rows={3} className="input" />
        </Field>
      </div>
      <DrawerFooter onCancel={() => onDone()} pending={pending} submitLabel="Save as Lost" />
    </form>
  );
}

function NumberForm({
  leadId, action: serverAction, field, label, submitLabel, onDone,
}: {
  leadId: number;
  action: (s: FormState, fd: FormData) => Promise<FormState>;
  field: string;
  label: string;
  submitLabel: string;
  onDone: (m?: string) => void;
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(serverAction, undefined);
  useDone(state, onDone);
  const fe = state?.fieldErrors ?? {};
  return (
    <form onSubmit={submitKeepingValues(action)} className="flex flex-1 flex-col">
      <div className="flex-1 space-y-5 overflow-y-auto p-6">
        <input type="hidden" name="leadId" value={leadId} />
        <FormError message={state?.error} />
        <Field label={label} name={field} error={fe[field]} required>
          <input id={field} name={field} className="input" autoFocus />
        </Field>
        <Field label="Remarks" name="remarks" error={fe.remarks}>
          <textarea id="remarks" name="remarks" rows={3} className="input" />
        </Field>
      </div>
      <DrawerFooter onCancel={() => onDone()} pending={pending} submitLabel={submitLabel} />
    </form>
  );
}

const btn = "inline-flex cursor-pointer items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium shadow-xs";

export function SoLeadActions({
  leadId, leadName, today, testDriveDone, icropStatus,
}: {
  leadId: number; leadName: string; today: string; testDriveDone: boolean;
  /** "none": never pushed. "queued": waiting for the local automation script. "filled": script has filled it in i-CROP. */
  icropStatus: "none" | "queued" | "filled";
}) {
  const [open, setOpen] = useState<Kind | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [tdPending, startTd] = useTransition();
  const [icropPending, startIcrop] = useTransition();
  const router = useRouter();
  const done = (m?: string) => {
    setOpen(null);
    if (m) {
      setToast(m);
      router.refresh();
    }
  };
  const onTestDrive = () =>
    startTd(async () => {
      const r = await toggleTestDrive(leadId);
      setToast(r.message);
      router.refresh();
    });
  const onIcropPush = () =>
    startIcrop(async () => {
      const r = await requestIcropPush(leadId);
      setToast(r.message);
      router.refresh();
    });

  return (
    <>
      <div className="flex flex-wrap gap-2">
        <button onClick={() => setOpen("followup")} className={`${btn} bg-amber-500 text-white hover:bg-amber-600`}>
          <CalendarClock size={16} /> Follow-up
        </button>
        <button onClick={() => setOpen("booked")} className={`${btn} bg-violet-600 text-white hover:bg-violet-700`}>
          <ShoppingBag size={16} /> Booked
        </button>
        <button onClick={() => setOpen("retailed")} className={`${btn} bg-emerald-600 text-white hover:bg-emerald-700`}>
          <Truck size={16} /> Retailed
        </button>
        <button onClick={() => setOpen("lost")} className={`${btn} border border-slate-300 bg-white text-red-600 hover:bg-red-50`}>
          <XCircle size={16} /> Lost
        </button>
        <button
          onClick={onTestDrive}
          disabled={tdPending}
          aria-pressed={testDriveDone}
          title={testDriveDone ? "Click to unmark" : "Mark test drive as done"}
          className={`${btn} border ${
            testDriveDone ? "border-emerald-600 bg-emerald-50 text-emerald-700 hover:bg-emerald-100" : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
          }`}
        >
          {tdPending ? <Loader2 size={16} className="animate-spin" /> : testDriveDone ? <CheckCircle2 size={16} /> : <Circle size={16} />}
          Test Drive Done
        </button>
        <button
          onClick={onIcropPush}
          disabled={icropPending}
          title={
            icropStatus === "filled"
              ? "Already filled into i-CROP — click to queue again"
              : icropStatus === "queued"
                ? "Waiting for the local automation script to fill it in"
                : "Queue this lead for the local i-CROP automation script"
          }
          className={`${btn} border ${
            icropStatus === "filled"
              ? "border-emerald-600 bg-emerald-50 text-emerald-700"
              : icropStatus === "queued"
                ? "border-amber-400 bg-amber-50 text-amber-700 hover:bg-amber-100"
                : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
          }`}
        >
          {icropPending ? <Loader2 size={16} className="animate-spin" /> : <UploadCloud size={16} />}
          {icropStatus === "filled" ? "Filled in i-CROP" : icropStatus === "queued" ? "Queued for i-CROP" : "Push to i-CROP"}
        </button>
      </div>
      {open === "followup" && (
        <Drawer title="Follow-up" subtitle={leadName} onClose={() => setOpen(null)}>
          <FollowUpForm leadId={leadId} today={today} onDone={done} />
        </Drawer>
      )}
      {open === "lost" && (
        <Drawer title="Mark as Lost" subtitle={leadName} onClose={() => setOpen(null)}>
          <LostForm leadId={leadId} onDone={done} />
        </Drawer>
      )}
      {open === "booked" && (
        <Drawer title="Mark as Booked" subtitle={leadName} onClose={() => setOpen(null)}>
          <NumberForm leadId={leadId} action={markBooked} field="orderId" label="Order ID" submitLabel="Save as Booked" onDone={done} />
        </Drawer>
      )}
      {open === "retailed" && (
        <Drawer title="Mark as Retailed" subtitle={leadName} onClose={() => setOpen(null)}>
          <NumberForm leadId={leadId} action={markRetailed} field="dnNumber" label="DN Number" submitLabel="Save as Retailed" onDone={done} />
        </Drawer>
      )}
      {toast && <Toast message={toast} onDone={() => setToast(null)} />}
    </>
  );
}
