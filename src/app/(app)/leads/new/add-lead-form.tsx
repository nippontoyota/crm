"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Field, FormError, Select, SubmitButton, submitKeepingValues, type FormState } from "@/components/ui";
import { LEAD_SOURCES, SO_LEAD_SOURCES } from "@/lib/lead-options";
import type { QualifiedOptions } from "@/lib/lead-form-options";
import { addLead } from "../actions";
import { QualifiedFields } from "../qualified-fields";

const MANUAL_SOURCES = LEAD_SOURCES.filter((s) => !["Excel Upload", "Marketing Agent", "CAC", "Sales Cold Call", "Service Reference"].includes(s));

export function AddLeadForm({
  role, options, cacs, today, cancelHref = "/leads",
}: { role: string; options: QualifiedOptions; cacs: { id: string; name: string }[]; today: string; cancelHref?: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(addLead, undefined);
  const fe = state?.fieldErrors ?? {};
  const hasErrors = Object.keys(fe).length > 0;
  const isSo = role === "SALES_OFFICER";
  // CAC and Sales Officers add leads they have already spoken to, so they answer the qualification questions.
  const isCac = role === "CAC" || isSo;

  return (
    <form onSubmit={submitKeepingValues(action)} className="mt-6 space-y-6">
      <FormError message={state?.error ?? (hasErrors ? "Please fill in the highlighted fields." : undefined)} />

      <div className="card space-y-4 p-6">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-400">Customer</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Customer name" name="name" error={fe.name} required>
            <input id="name" name="name" className="input" />
          </Field>
          <Field label="Mobile number" name="phone" error={fe.phone} required>
            <input id="phone" name="phone" type="tel" inputMode="tel" className="input" placeholder="98765 43210" />
          </Field>
          <Field label="Email" name="email" error={fe.email}>
            <input id="email" name="email" type="email" className="input" />
          </Field>
          <Field label="City" name="city" error={fe.city}>
            <input id="city" name="city" className="input" />
          </Field>
          {role === "MARKETING_AGENT" ? (
            <>
              <input type="hidden" name="source" value="Marketing Agent" />
              <Field label="Event name" name="eventName" error={fe.eventName} required>
                <input id="eventName" name="eventName" className="input" placeholder="e.g. Lulu Mall display" />
              </Field>
            </>
          ) : (
            <Field label="Lead source" name="source" error={fe.source} required>
              <Select name="source" options={isSo ? SO_LEAD_SOURCES : MANUAL_SOURCES} defaultValue={isCac ? "Walk-in" : undefined} />
            </Field>
          )}
          {!isCac && (
            <Field label="Interested model" name="modelId" error={fe.modelId}>
              <Select name="modelId" options={options.models.map((m) => ({ value: m.id, label: m.name }))} placeholder="Not known" />
            </Field>
          )}
        </div>
        {!isCac && (
          <Field label="Remarks" name="enquiryNote" error={fe.enquiryNote}>
            <textarea id="enquiryNote" name="enquiryNote" rows={3} className="input" placeholder="What the customer asked about" />
          </Field>
        )}
        {role === "ADMIN" && (
          <Field label="Assign to" name="assignTo">
            <select id="assignTo" name="assignTo" defaultValue="round_robin" className="input sm:w-1/2">
              <option value="round_robin">Round robin (next CAC in turn)</option>
              <option value="none">Leave unassigned</option>
              {cacs.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </Field>
        )}
      </div>

      {isCac && (
        <div className="card p-6">
          <QualifiedFields options={options} errors={fe} today={today} handOver={!isSo} />
        </div>
      )}

      <div className="flex justify-end gap-3">
        <Link href={cancelHref} className="btn-secondary">Cancel</Link>
        <SubmitButton pending={pending}>{isSo ? "Save lead" : isCac ? "Save qualified lead" : "Add lead"}</SubmitButton>
      </div>
    </form>
  );
}
