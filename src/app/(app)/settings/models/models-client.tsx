"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { Pencil, Plus } from "lucide-react";
import { Drawer, DrawerFooter, Field, FormError, Toast, submitKeepingValues, type FormState } from "@/components/ui";
import { addVariants, saveModel, setModelActive, setVariantActive } from "../actions";

function useToast() {
  const [toast, setToast] = useState<string | null>(null);
  return { setToast, node: toast && <Toast message={toast} onDone={() => setToast(null)} /> };
}

function ModelForm({ model, onDone }: { model?: { id: string; name: string }; onDone: (m?: string) => void }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveModel, undefined);
  useEffect(() => {
    if (state?.ok) onDone(state.message);
  }, [state, onDone]);
  return (
    <form onSubmit={submitKeepingValues(action)} className="flex flex-1 flex-col">
      <div className="flex-1 space-y-5 p-6">
        <FormError message={state?.error} />
        {model && <input type="hidden" name="id" value={model.id} />}
        <Field label="Model name" name="name" error={state?.fieldErrors?.name} required>
          <input id="name" name="name" defaultValue={model?.name} className="input" placeholder="e.g. Model X" />
        </Field>
      </div>
      <DrawerFooter onCancel={() => onDone()} pending={pending} submitLabel={model ? "Save" : "Add model"} />
    </form>
  );
}

export function ModelButton({ model }: { model?: { id: string; name: string } }) {
  const [open, setOpen] = useState(false);
  const t = useToast();
  return (
    <>
      {model ? (
        <button onClick={() => setOpen(true)} className="btn-secondary px-3 py-1.5" aria-label={`Rename ${model.name}`}>
          <Pencil size={14} />
        </button>
      ) : (
        <button onClick={() => setOpen(true)} className="btn-primary"><Plus size={16} /> Add model</button>
      )}
      {open && (
        <Drawer title={model ? "Rename model" : "Add model"} onClose={() => setOpen(false)}>
          <ModelForm model={model} onDone={(m) => { setOpen(false); if (m) t.setToast(m); }} />
        </Drawer>
      )}
      {t.node}
    </>
  );
}

export function ModelToggle({ id, isActive }: { id: string; isActive: boolean }) {
  const [pending, start] = useTransition();
  return (
    <button
      disabled={pending}
      onClick={() => start(() => setModelActive(id, !isActive))}
      className={`btn-secondary px-3 py-1.5 ${isActive ? "text-red-600" : "text-emerald-700"}`}
    >
      {isActive ? "Deactivate" : "Activate"}
    </button>
  );
}

export function VariantChip({ id, name, isActive }: { id: string; name: string; isActive: boolean }) {
  const [pending, start] = useTransition();
  return (
    <button
      disabled={pending}
      title={isActive ? "Click to deactivate" : "Click to activate"}
      onClick={() => start(() => setVariantActive(id, !isActive))}
      className={`cursor-pointer rounded-full border px-3 py-1 text-xs font-medium ${
        isActive ? "border-slate-300 bg-white text-slate-700 hover:border-red-300" : "border-dashed border-slate-300 text-slate-400 line-through"
      }`}
    >
      {name}
    </button>
  );
}

function VariantsForm({ modelId, onDone }: { modelId: string; onDone: (m?: string) => void }) {
  const [state, action, pending] = useActionState<FormState, FormData>(addVariants, undefined);
  useEffect(() => {
    if (state?.ok) onDone(state.message);
  }, [state, onDone]);
  return (
    <form onSubmit={submitKeepingValues(action)} className="flex flex-1 flex-col">
      <div className="flex-1 space-y-5 p-6">
        <input type="hidden" name="modelId" value={modelId} />
        <Field label="Variants" name="names" error={state?.fieldErrors?.names} hint="One per line, or separated by commas." required>
          <textarea id="names" name="names" rows={6} className="input" placeholder={"LXi\nVXi\nZXi"} />
        </Field>
      </div>
      <DrawerFooter onCancel={() => onDone()} pending={pending} submitLabel="Add variants" />
    </form>
  );
}

export function AddVariantsButton({ modelId, modelName }: { modelId: string; modelName: string }) {
  const [open, setOpen] = useState(false);
  const t = useToast();
  return (
    <>
      <button onClick={() => setOpen(true)} className="cursor-pointer rounded-full border border-dashed border-brand-300 px-3 py-1 text-xs font-medium text-brand-600 hover:bg-brand-50">
        + Add variants
      </button>
      {open && (
        <Drawer title="Add variants" subtitle={modelName} onClose={() => setOpen(false)}>
          <VariantsForm modelId={modelId} onDone={(m) => { setOpen(false); if (m) t.setToast(m); }} />
        </Drawer>
      )}
      {t.node}
    </>
  );
}
