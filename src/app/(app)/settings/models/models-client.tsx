"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus } from "lucide-react";
import { Drawer, DrawerFooter, Field, FormError, Toast, submitKeepingValues, type FormState } from "@/components/ui";
import { addVariantColors, addVariants, saveModel, setModelActive, setVariantActive, setVariantColorActive } from "../actions";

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
  const router = useRouter();
  return (
    <button
      disabled={pending}
      onClick={() => start(async () => { await setModelActive(id, !isActive); router.refresh(); })}
      className={`btn-secondary px-3 py-1.5 ${isActive ? "text-red-600" : "text-emerald-700"}`}
    >
      {isActive ? "Deactivate" : "Activate"}
    </button>
  );
}

function ColorChip({ id, name, isActive }: { id: string; name: string; isActive: boolean }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <button
      disabled={pending}
      title={isActive ? "Click to deactivate" : "Click to activate"}
      onClick={() => start(async () => { await setVariantColorActive(id, !isActive); router.refresh(); })}
      className={`cursor-pointer rounded-full border px-3 py-1 text-xs font-medium ${
        isActive ? "border-slate-300 bg-white text-slate-700 hover:border-red-300" : "border-dashed border-slate-300 text-slate-400 line-through"
      }`}
    >
      {name}
    </button>
  );
}

export function SuffixRow({ id, name, isActive, colors }: {
  id: string;
  name: string;
  isActive: boolean;
  colors: { id: string; name: string; isActive: boolean }[];
}) {
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <div className={`rounded-lg border p-3 ${isActive ? "border-slate-200" : "border-dashed border-slate-300 opacity-60"}`}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-medium text-slate-800">{name}</span>
        <button
          disabled={pending}
          onClick={() => start(async () => { await setVariantActive(id, !isActive); router.refresh(); })}
          className={`text-xs font-medium ${isActive ? "text-red-600 hover:underline" : "text-emerald-700 hover:underline"}`}
        >
          {pending ? "…" : isActive ? "Deactivate suffix" : "Activate suffix"}
        </button>
        <AddColorsButton variantId={id} variantName={name} />
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        {colors.map(color => <ColorChip key={color.id} {...color} />)}
        {!colors.length && <span className="text-xs text-slate-400">No colors configured</span>}
      </div>
    </div>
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
        <Field label="Suffixes" name="names" error={state?.fieldErrors?.names} hint="One per line, or separated by commas." required>
          <textarea id="names" name="names" rows={6} className="input" placeholder={"LXi\nVXi\nZXi"} />
        </Field>
      </div>
      <DrawerFooter onCancel={() => onDone()} pending={pending} submitLabel="Add suffixes" />
    </form>
  );
}

export function AddVariantsButton({ modelId, modelName }: { modelId: string; modelName: string }) {
  const [open, setOpen] = useState(false);
  const t = useToast();
  return (
    <>
      <button onClick={() => setOpen(true)} className="cursor-pointer rounded-full border border-dashed border-brand-300 px-3 py-1 text-xs font-medium text-brand-600 hover:bg-brand-50">
        + Add suffixes
      </button>
      {open && (
        <Drawer title="Add suffixes" subtitle={modelName} onClose={() => setOpen(false)}>
          <VariantsForm modelId={modelId} onDone={(m) => { setOpen(false); if (m) t.setToast(m); }} />
        </Drawer>
      )}
      {t.node}
    </>
  );
}

function ColorsForm({ variantId, onDone }: { variantId: string; onDone: (message?: string) => void }) {
  const [state, action, pending] = useActionState<FormState, FormData>(addVariantColors, undefined);
  useEffect(() => {
    if (state?.ok) onDone(state.message);
  }, [state, onDone]);
  return (
    <form onSubmit={submitKeepingValues(action)} className="flex flex-1 flex-col">
      <div className="flex-1 space-y-5 p-6">
        <input type="hidden" name="variantId" value={variantId} />
        <FormError message={state?.error} />
        <Field label="Colours" name="names" error={state?.fieldErrors?.names} hint="One per line, or separated by commas." required>
          <textarea id="names" name="names" rows={6} className="input" placeholder={"White\nBlack\nSilver"} />
        </Field>
      </div>
      <DrawerFooter onCancel={() => onDone()} pending={pending} submitLabel="Add colors" />
    </form>
  );
}

function AddColorsButton({ variantId, variantName }: { variantId: string; variantName: string }) {
  const [open, setOpen] = useState(false);
  const t = useToast();
  return (
    <>
      <button onClick={() => setOpen(true)} className="text-xs font-medium text-brand-700 hover:underline">Add colours</button>
      {open && (
        <Drawer title="Add colours" subtitle={variantName} onClose={() => setOpen(false)}>
          <ColorsForm variantId={variantId} onDone={message => { setOpen(false); if (message) t.setToast(message); }} />
        </Drawer>
      )}
      {t.node}
    </>
  );
}
