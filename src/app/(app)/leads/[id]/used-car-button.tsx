"use client";

import { useActionState, useEffect } from "react";
import { Car } from "lucide-react";
import { Drawer, DrawerFooter, Field, FormError, Select, submitKeepingValues, type FormState } from "@/components/ui";
import type { QualifiedOptions } from "@/lib/lead-form-options";
import { markUsedCar } from "../actions";
import { ReplacementTradeInFields, type QualifiedDefaults } from "../qualified-fields";

export function UsedCarButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="lead-action cursor-pointer border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
    >
      <Car size={16} /> Used car
    </button>
  );
}

function UsedCarForm({ leadId, options, defaults, today, onDone }: {
  leadId: number; options: QualifiedOptions; defaults: QualifiedDefaults; today: string; onDone: (m?: string) => void;
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(markUsedCar, undefined);
  useEffect(() => {
    if (state?.ok) onDone(state.message);
  }, [state, onDone]);
  const hasErrors = !!state?.fieldErrors && Object.keys(state.fieldErrors).length > 0;
  const errors = state?.fieldErrors ?? {};
  return (
    <form onSubmit={submitKeepingValues(action)} className="flex flex-1 flex-col overflow-hidden">
      <div className="flex-1 space-y-5 overflow-y-auto p-6">
        <input type="hidden" name="leadId" value={leadId} />
        <FormError message={state?.error ?? (hasErrors ? "Please fill in the highlighted fields." : undefined)} />
        <fieldset className="space-y-4">
          <legend className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-400">Used car details</legend>
          <ReplacementTradeInFields errors={errors} defaults={defaults} today={today} />
        </fieldset>
        <fieldset className="space-y-4">
          <legend className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-400">Hand over</legend>
          <p className="text-xs text-slate-500">This lead moves out of your queue and into the Used Cars queue, which is shared across all branches.</p>
          <Field label="Branch" name="branchId" error={errors.branchId} required
            hint={options.branches.length === 0 ? "No branches configured. Ask the admin to add them." : undefined}>
            <Select
              name="branchId"
              defaultValue={defaults.branchId ?? ""}
              options={options.branches.map((b) => ({ value: b.id, label: b.name }))}
            />
          </Field>
          <Field label="Remarks" name="remarks" error={errors.remarks}>
            <textarea id="remarks" name="remarks" rows={3} defaultValue={defaults.remarks} className="input" />
          </Field>
        </fieldset>
      </div>
      <DrawerFooter onCancel={() => onDone()} pending={pending} submitLabel="Send to Used Cars" />
    </form>
  );
}

export function UsedCarDrawer({ leadId, leadName, options, defaults, today, onDone }: {
  leadId: number; leadName: string; options: QualifiedOptions; defaults: QualifiedDefaults; today: string; onDone: (m?: string) => void;
}) {
  return (
    <Drawer title="Used Car" subtitle={leadName} onClose={() => onDone()} wide>
      <UsedCarForm leadId={leadId} options={options} defaults={defaults} today={today} onDone={onDone} />
    </Drawer>
  );
}
