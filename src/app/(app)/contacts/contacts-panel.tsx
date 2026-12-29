"use client";

import Link from "next/link";
import { useActionState, useRef, useState, startTransition } from "react";
import { Trash2 } from "lucide-react";
import { Loader2 } from "lucide-react";
import { Field, FormError, Select, Toast } from "@/components/ui";
import { saveContact, saveAndConvertContact, deleteContact } from "./actions";

type Model = { id: string; name: string };
type Contact = {
  id: string;
  name: string;
  phone: string;
  address: string | null;
  pincode: string | null;
  modelName: string | null;
  createdAt: string;
  convertedAt: string | null;
  convertedLeadId: number | null;
  convertedLeadNo: string | null;
};

export function ContactsPanel({ models, contacts }: { models: Model[]; contacts: Contact[] }) {
  const [saveState, saveAction, savePending] = useActionState(saveContact, undefined);
  const [convertState, convertAction, convertPending] = useActionState(saveAndConvertContact, undefined);
  const formRef = useRef<HTMLFormElement>(null);
  const [toast, setToast] = useState<string | null>(null);
  const pending = savePending || convertPending;

  const handleResult = (ok?: boolean, message?: string) => {
    if (ok) {
      formRef.current?.reset();
      if (message) setToast(message);
    }
  };
  if (saveState?.ok && saveState.message && toast !== saveState.message) handleResult(true, saveState.message);
  if (convertState?.ok && convertState.message && toast !== convertState.message) handleResult(true, convertState.message);

  const errors = { ...(saveState?.fieldErrors ?? {}), ...(convertState?.fieldErrors ?? {}) };
  const errorMessage = convertState?.error ?? saveState?.error;

  return (
    <div className="mt-4 grid gap-6 md:grid-cols-[minmax(0,420px)_1fr]">
      <form
        ref={formRef}
        onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          const which = (e.nativeEvent as SubmitEvent).submitter?.getAttribute("data-action");
          startTransition(() => (which === "convert" ? convertAction(fd) : saveAction(fd)));
        }}
        className="card space-y-4"
      >
        <h2 className="font-semibold">New contact</h2>
        <Field label="Customer name" name="name" required error={errors.name}>
          <input type="text" name="name" className="input" maxLength={80} required />
        </Field>
        <Field label="Mobile number" name="phone" required error={errors.phone}>
          <input type="tel" name="phone" className="input" inputMode="numeric" required />
        </Field>
        <Field label="Interested model" name="modelId" error={errors.modelId}>
          <Select name="modelId" options={models.map((m) => ({ value: m.id, label: m.name }))} placeholder="Select model" />
        </Field>
        <Field label="Address" name="address" error={errors.address}>
          <textarea name="address" rows={3} className="input" maxLength={500} />
        </Field>
        <Field label="Pincode" name="pincode" error={errors.pincode}>
          <input type="text" name="pincode" className="input" inputMode="numeric" maxLength={6} />
        </Field>
        <FormError message={errorMessage} />
        <div className="flex flex-wrap items-center justify-end gap-3">
          <button type="submit" data-action="save" disabled={pending} className="btn-secondary inline-flex items-center gap-2">
            {savePending && <Loader2 size={16} className="animate-spin" />}
            Save
          </button>
          <button type="submit" data-action="convert" disabled={pending} className="btn-primary inline-flex items-center gap-2">
            {convertPending && <Loader2 size={16} className="animate-spin" />}
            Save & Convert to Enquiry
          </button>
        </div>
      </form>

      <div className="card">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">Your contacts</h2>
          <span className="text-xs text-slate-500">{contacts.length}</span>
        </div>
        {contacts.length === 0 ? (
          <p className="mt-6 text-sm text-slate-500">No contacts yet. Fill the form to add one.</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-500">
                  <th className="py-2 pr-3 font-medium">Name</th>
                  <th className="py-2 pr-3 font-medium">Mobile</th>
                  <th className="py-2 pr-3 font-medium">Model</th>
                  <th className="py-2 pr-3 font-medium">Pincode</th>
                  <th className="py-2 pr-3 font-medium">Status</th>
                  <th className="py-2 font-medium" />
                </tr>
              </thead>
              <tbody>
                {contacts.map((c) => (
                  <tr key={c.id} className="border-b border-slate-100 last:border-0">
                    <td className="py-2.5 pr-3 font-medium text-slate-900">{c.name}</td>
                    <td className="py-2.5 pr-3 text-slate-600">{c.phone}</td>
                    <td className="py-2.5 pr-3 text-slate-600">{c.modelName ?? "—"}</td>
                    <td className="py-2.5 pr-3 text-slate-600">{c.pincode ?? "—"}</td>
                    <td className="py-2.5 pr-3">
                      {c.convertedLeadId ? (
                        <Link href={`/leads/${c.convertedLeadId}`} className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">
                          Converted · {c.convertedLeadNo}
                        </Link>
                      ) : (
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">Saved</span>
                      )}
                    </td>
                    <td className="py-2.5">
                      {!c.convertedLeadId && (
                        <button
                          type="button"
                          onClick={() => {
                            if (confirm(`Delete ${c.name}?`)) startTransition(() => deleteContact(c.id));
                          }}
                          className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-red-600"
                          title="Delete"
                        >
                          <Trash2 size={16} />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {toast && <Toast message={toast} onDone={() => setToast(null)} />}
    </div>
  );
}
