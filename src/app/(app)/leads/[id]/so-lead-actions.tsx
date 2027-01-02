"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { Ban, CalendarClock, CheckCircle2, Circle, Loader2, ShoppingBag, Truck, XCircle } from "lucide-react";
import { ChoiceGroup, Drawer, DrawerFooter, Field, FormError, Select, Toast, submitKeepingValues, type FormState } from "@/components/ui";
import { SO_BOOKING_CANCEL_OTHER, SO_BOOKING_CANCEL_REASONS, SO_FOLLOW_UP_REASONS, SO_LOST_DETAIL_PROMPT, SO_LOST_REASONS } from "@/lib/lead-options";
import { cancelBooking, markBooked, markRetailed, soFollowUp, soLost, toggleTestDrive } from "../so-actions";

type Kind = "followup" | "lost" | "booked" | "cancel-booking" | "retailed";
type BookingSuffix = { id: string; name: string; colors: { id: string; name: string }[] };
type BookingModel = { id: string; name: string; variants: BookingSuffix[] };
type BookingDefaults = {
  modelId: string; suffix1Id: string; color1Id: string; suffix2Id: string; color2Id: string;
  customerName: string; aadhaarPhone: string; secondPhone: string; address: string;
  pincode: string; panCard: string; amount: string; remarks: string;
};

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

function BookingForm({ leadId, catalog, defaults, onDone }: {
  leadId: number; catalog: BookingModel[]; defaults: BookingDefaults; onDone: (message?: string) => void;
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(markBooked, undefined);
  const [modelId, setModelId] = useState(defaults.modelId);
  const [suffix1Id, setSuffix1Id] = useState(defaults.suffix1Id);
  const [color1Id, setColor1Id] = useState(defaults.color1Id);
  const [suffix2Id, setSuffix2Id] = useState(defaults.suffix2Id);
  const [color2Id, setColor2Id] = useState(defaults.color2Id);
  useDone(state, onDone);
  const errors = state?.fieldErrors ?? {};
  const model = catalog.find(item => item.id === modelId);
  const suffixes = model?.variants ?? [];
  const suffix1 = suffixes.find(item => item.id === suffix1Id);
  const suffix2 = suffixes.find(item => item.id === suffix2Id);
  const colors1 = suffix1?.colors ?? [];
  const selectedColor1 = colors1.find(item => item.id === color1Id);
  const color1Name = selectedColor1?.name.trim().toLocaleLowerCase("en-US");
  const colors2 = (suffix2?.colors ?? []).filter(color => color.name.trim().toLocaleLowerCase("en-US") !== color1Name);

  return (
    <form onSubmit={submitKeepingValues(action)} className="flex flex-1 flex-col overflow-hidden">
      <div className="flex-1 space-y-5 overflow-y-auto p-6">
        <input type="hidden" name="leadId" value={leadId} />
        <FormError message={state?.error} />
        {!catalog.length && <p className="rounded-md bg-amber-50 p-3 text-sm text-amber-800">No active vehicle options are configured. Ask an admin to add a model, suffix, and colors.</p>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Customer name" name="customerName" error={errors.customerName} required>
            <input id="customerName" name="customerName" defaultValue={defaults.customerName} className="input" autoFocus />
          </Field>
          <Field label="Phone linked to Aadhaar" name="aadhaarPhone" error={errors.aadhaarPhone} required>
            <input id="aadhaarPhone" name="aadhaarPhone" type="tel" inputMode="numeric" defaultValue={defaults.aadhaarPhone} className="input" />
          </Field>
          <Field label="Second phone number (optional)" name="secondPhone" error={errors.secondPhone}>
            <input id="secondPhone" name="secondPhone" type="tel" inputMode="numeric" defaultValue={defaults.secondPhone} className="input" />
          </Field>
          <Field label="Booking amount collected" name="amount" error={errors.amount} required>
            <input id="amount" name="amount" type="number" min="0.01" step="0.01" defaultValue={defaults.amount} className="input" />
          </Field>
          <Field label="Customer address" name="address" error={errors.address} required className="sm:col-span-2">
            <textarea id="address" name="address" rows={2} defaultValue={defaults.address} className="input" />
          </Field>
          <Field label="Pincode" name="pincode" error={errors.pincode} required>
            <input id="pincode" name="pincode" inputMode="numeric" maxLength={6} defaultValue={defaults.pincode} className="input" />
          </Field>
          <Field label="PAN Card no." name="panCard" error={errors.panCard} hint="e.g. ABCDE1234F">
            <input id="panCard" name="panCard" maxLength={10} defaultValue={defaults.panCard}
              autoCapitalize="characters" autoCorrect="off" spellCheck={false}
              onInput={e => { const t = e.currentTarget; t.value = t.value.toUpperCase(); }}
              className="input uppercase" style={{ textTransform: "uppercase" }} />
          </Field>
        </div>

        <div className="border-t border-slate-200 pt-4">
          <h3 className="mb-3 text-sm font-semibold text-slate-800">Booked vehicle</h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Model" name="modelId" error={errors.modelId} required>
              <Select name="modelId" value={modelId} onChange={value => {
                setModelId(value); setSuffix1Id(""); setColor1Id(""); setSuffix2Id(""); setColor2Id("");
              }} options={catalog.map(item => ({ value: item.id, label: item.name }))} disabled={!catalog.length} />
            </Field>
            <Field label="Suffix 1" name="suffix1Id" error={errors.suffix1Id} required>
              <Select name="suffix1Id" value={suffix1Id} onChange={value => {
                setSuffix1Id(value); setColor1Id(""); setSuffix2Id(""); setColor2Id("");
              }} options={suffixes.map(item => ({ value: item.id, label: item.name }))} disabled={!modelId} placeholder="Select model first" />
            </Field>
            <Field label="Colour 1" name="color1Id" error={errors.color1Id} required>
              <Select name="color1Id" value={color1Id} onChange={value => {
                const nextName = colors1.find(color => color.id === value)?.name.trim().toLocaleLowerCase("en-US");
                if (suffix2?.colors.some(color => color.name.trim().toLocaleLowerCase("en-US") === nextName)) setColor2Id("");
                setColor1Id(value);
              }} options={colors1.map(item => ({ value: item.id, label: item.name }))} disabled={!suffix1Id} placeholder="Select suffix 1 first" />
            </Field>
            <Field label="Suffix 2 (optional)" name="suffix2Id" error={errors.suffix2Id}>
              <Select name="suffix2Id" value={suffix2Id} onChange={value => { setSuffix2Id(value); setColor2Id(""); }}
                options={suffixes.filter(item => item.id !== suffix1Id).map(item => ({ value: item.id, label: item.name }))}
                disabled={!modelId} placeholder="No second suffix" />
            </Field>
            <Field label="Colour 2 (optional)" name="color2Id" error={errors.color2Id}>
              <Select name="color2Id" value={color2Id} onChange={setColor2Id} options={colors2.map(item => ({ value: item.id, label: item.name }))}
                disabled={!suffix2Id} placeholder={suffix2Id ? "No second colour" : "Select suffix 2 first"} />
            </Field>
          </div>
        </div>
        <Field label="Remarks" name="remarks" error={errors.remarks}>
          <textarea id="remarks" name="remarks" rows={2} defaultValue={defaults.remarks} className="input" />
        </Field>
      </div>
      <DrawerFooter onCancel={() => onDone()} pending={pending} submitLabel="Save booking" />
    </form>
  );
}

function CancelBookingForm({ leadId, onDone }: { leadId: number; onDone: (message?: string) => void }) {
  const [state, action, pending] = useActionState<FormState, FormData>(cancelBooking, undefined);
  const [reason, setReason] = useState("");
  useDone(state, onDone);
  const fe = state?.fieldErrors ?? {};
  return (
    <form onSubmit={submitKeepingValues(action)} className="flex flex-1 flex-col overflow-hidden">
      <div className="flex-1 space-y-5 overflow-y-auto p-6">
        <input type="hidden" name="leadId" value={leadId} />
        <FormError message={state?.error} />
        <Field label="Reason" name="reason" error={fe.reason} required>
          <Select name="reason" value={reason} onChange={setReason} options={SO_BOOKING_CANCEL_REASONS} placeholder="Select cancellation reason" />
        </Field>
        {reason === SO_BOOKING_CANCEL_OTHER && (
          <Field label="Remarks" name="remarks" error={fe.remarks} required>
            <textarea id="remarks" name="remarks" rows={3} className="input" placeholder="Enter the cancellation remark" autoFocus />
          </Field>
        )}
      </div>
      <DrawerFooter onCancel={() => onDone()} pending={pending} submitLabel="Cancel Booking" />
    </form>
  );
}

const btn = "lead-action cursor-pointer";

export function SoLeadActions({
  leadId, leadName, today, testDriveDone, bookingCatalog, bookingDefaults,
  soStatus, canCancelBooking,
}: {
  leadId: number; leadName: string; today: string; testDriveDone: boolean;
  bookingCatalog: BookingModel[]; bookingDefaults: BookingDefaults;
  soStatus: string | null; canCancelBooking: boolean;
}) {
  const [open, setOpen] = useState<Kind | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [tdPending, startTd] = useTransition();
  const done = (m?: string) => {
    setOpen(null);
    if (m) {
      setToast(m);
    }
  };
  const onTestDrive = () =>
    startTd(async () => {
      const r = await toggleTestDrive(leadId);
      setToast(r.message);
    });

  return (
    <>
      <div className="flex flex-wrap gap-2 @min-[60rem]:justify-end [&>button]:grow @min-[60rem]:[&>button]:grow-0">
        <button onClick={() => setOpen("followup")} className={`${btn} bg-amber-500 text-white hover:bg-amber-600`}>
          <CalendarClock size={16} /> Follow-up
        </button>
        {soStatus === "BOOKED"
          ? canCancelBooking && (
              <button onClick={() => setOpen("cancel-booking")} className={`${btn} border border-rose-300 bg-rose-50 text-rose-700 hover:bg-rose-100`}>
                <Ban size={16} /> Cancel Booking
              </button>
            )
          : <button onClick={() => setOpen("booked")} className={`${btn} bg-violet-600 text-white hover:bg-violet-700`}>
              <ShoppingBag size={16} /> Booked
            </button>}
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
        <Drawer title="Mark as Booked" subtitle={leadName} onClose={() => setOpen(null)} wide>
          <BookingForm leadId={leadId} catalog={bookingCatalog} defaults={bookingDefaults} onDone={done} />
        </Drawer>
      )}
      {open === "cancel-booking" && (
        <Drawer title="Cancel Booking" subtitle={leadName} onClose={() => setOpen(null)}>
          <CancelBookingForm leadId={leadId} onDone={done} />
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
