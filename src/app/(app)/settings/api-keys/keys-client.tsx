"use client";

import { useActionState, useState, useTransition } from "react";
import { Check, Copy, Plus } from "lucide-react";
import { Drawer, DrawerFooter, Field, FormError, Select, submitKeepingValues, type FormState } from "@/components/ui";
import { LEAD_SOURCES } from "@/lib/lead-options";
import { createApiKey, revokeApiKey } from "../actions";

function KeyForm({ onClose }: { onClose: () => void }) {
  const [state, action, pending] = useActionState<FormState, FormData>(createApiKey, undefined);
  const [copied, setCopied] = useState(false);
  const key = state?.ok ? String(state.data) : null;

  if (key) {
    return (
      <div className="flex flex-1 flex-col">
        <div className="flex-1 space-y-4 p-6">
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
            Copy this key now. For security it won&apos;t be shown again.
          </div>
          <div className="flex gap-2">
            <input readOnly value={key} className="input font-mono text-xs" onFocus={(e) => e.target.select()} />
            <button
              type="button"
              className="btn-secondary shrink-0"
              onClick={async () => {
                await navigator.clipboard.writeText(key);
                setCopied(true);
              }}
            >
              {copied ? <Check size={16} /> : <Copy size={16} />} {copied ? "Copied" : "Copy"}
            </button>
          </div>
        </div>
        <div className="flex justify-end border-t border-slate-200 px-6 py-4">
          <button onClick={onClose} className="btn-primary">Done</button>
        </div>
      </div>
    );
  }

  const sources = LEAD_SOURCES.filter((s) => !["Excel Upload", "Marketing Agent", "CAC", "Walk-in"].includes(s));
  return (
    <form onSubmit={submitKeepingValues(action)} className="flex flex-1 flex-col">
      <div className="flex-1 space-y-5 p-6">
        <FormError message={state?.error} />
        <Field label="Source" name="source" error={state?.fieldErrors?.source} required>
          <Select name="source" options={sources} />
        </Field>
        <Field label="Key name" name="name" error={state?.fieldErrors?.name} hint="So you can tell keys apart, e.g. “CarWale live”." required>
          <input id="name" name="name" className="input" />
        </Field>
      </div>
      <DrawerFooter onCancel={onClose} pending={pending} submitLabel="Create key" />
    </form>
  );
}

export function CreateKeyButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)} className="btn-primary"><Plus size={16} /> Create key</button>
      {open && (
        <Drawer title="Create API key" onClose={() => setOpen(false)}>
          <KeyForm onClose={() => setOpen(false)} />
        </Drawer>
      )}
    </>
  );
}

export function RevokeKeyButton({ id, name }: { id: string; name: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      disabled={pending}
      className="btn-secondary px-3 py-1.5 text-red-600"
      onClick={() => {
        if (confirm(`Revoke "${name}"? That source will no longer be able to send leads.`)) start(() => revokeApiKey(id));
      }}
    >
      Revoke
    </button>
  );
}
