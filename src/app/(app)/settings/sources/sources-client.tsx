"use client";

import { useActionState, useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus } from "lucide-react";
import { Drawer, DrawerFooter, Field, FormError, Toast, submitKeepingValues, type FormState } from "@/components/ui";
import { ICROP_SOURCES } from "@/lib/icrop-sources";
import { addSubSources, saveSource, saveSubSource, setSourceActive, setSubSourceActive } from "../actions";

function useToast() {
  const [toast, setToast] = useState<string | null>(null);
  return { setToast, node: toast && <Toast message={toast} onDone={() => setToast(null)} /> };
}

type SourceInput = { id: string; name: string; icropSourceCode: string | null };

function SourceForm({ source, onDone }: { source?: SourceInput; onDone: (m?: string) => void }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveSource, undefined);
  useEffect(() => {
    if (state?.ok) onDone(state.message);
  }, [state, onDone]);
  return (
    <form onSubmit={submitKeepingValues(action)} className="flex flex-1 flex-col">
      <div className="flex-1 space-y-5 p-6">
        <FormError message={state?.error} />
        {source && <input type="hidden" name="id" value={source.id} />}
        <Field label="Source name" name="name" error={state?.fieldErrors?.name} required>
          <input id="name" name="name" defaultValue={source?.name} className="input" placeholder="e.g. Tele-in" />
        </Field>
        <Field
          label="i-CROP Mode/Source"
          name="icropSourceCode"
          error={state?.fieldErrors?.icropSourceCode}
          hint="Matches i-CROP's Source1 dropdown (#Source1ListId). The automation uses this when pushing leads."
        >
          <select id="icropSourceCode" name="icropSourceCode" defaultValue={source?.icropSourceCode ?? ""} className="input">
            <option value="">Not mapped</option>
            {ICROP_SOURCES.map((s) => (
              <option key={s.value} value={s.value}>{s.label} ({s.value})</option>
            ))}
          </select>
        </Field>
      </div>
      <DrawerFooter onCancel={() => onDone()} pending={pending} submitLabel={source ? "Save" : "Add source"} />
    </form>
  );
}

export function SourceButton({ source }: { source?: SourceInput }) {
  const [open, setOpen] = useState(false);
  const t = useToast();
  return (
    <>
      {source ? (
        <button onClick={() => setOpen(true)} className="btn-secondary px-3 py-1.5" aria-label={`Edit ${source.name}`}>
          <Pencil size={14} />
        </button>
      ) : (
        <button onClick={() => setOpen(true)} className="btn-primary"><Plus size={16} /> Add source</button>
      )}
      {open && (
        <Drawer title={source ? "Edit source" : "Add source"} onClose={() => setOpen(false)}>
          <SourceForm source={source} onDone={(m) => { setOpen(false); if (m) t.setToast(m); }} />
        </Drawer>
      )}
      {t.node}
    </>
  );
}

export function SourceToggle({ id, isActive }: { id: string; isActive: boolean }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <button
      disabled={pending}
      onClick={() => start(async () => { await setSourceActive(id, !isActive); router.refresh(); })}
      className={`btn-secondary px-3 py-1.5 ${isActive ? "text-red-600" : "text-emerald-700"}`}
    >
      {isActive ? "Deactivate" : "Activate"}
    </button>
  );
}

export function SubSourceChip({ name, isActive, mappedLabel }: { id: string; name: string; isActive: boolean; icropSubSourceCode: string | null; mappedLabel: string | null }) {
  return (
    <span
      title={mappedLabel ? `i-CROP: ${mappedLabel}` : "No i-CROP mapping"}
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${
        isActive ? "border-slate-300 bg-white text-slate-700" : "border-dashed border-slate-300 text-slate-400 line-through"
      }`}
    >
      {name}
      {mappedLabel ? (
        <span className="rounded-full bg-emerald-50 px-1.5 text-[10px] font-semibold text-emerald-700 ring-1 ring-emerald-200">✓</span>
      ) : (
        <span className="rounded-full bg-amber-50 px-1.5 text-[10px] font-semibold text-amber-700 ring-1 ring-amber-200">!</span>
      )}
    </span>
  );
}

type SubSourceInput = { id: string; name: string; isActive: boolean; icropSubSourceCode: string | null };

function SubSourceEditForm({
  sub, parentIcropSourceCode, parentIcropLabel, onDone,
}: { sub: SubSourceInput; parentIcropSourceCode: string | null; parentIcropLabel: string | null; onDone: (m?: string) => void }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveSubSource, undefined);
  const [pendingToggle, startToggle] = useTransition();
  const router = useRouter();
  useEffect(() => {
    if (state?.ok) onDone(state.message);
  }, [state, onDone]);
  const subOptions = useMemo(() => {
    if (!parentIcropSourceCode) return [];
    return ICROP_SOURCES.find((s) => s.value === parentIcropSourceCode)?.subSources ?? [];
  }, [parentIcropSourceCode]);
  return (
    <form onSubmit={submitKeepingValues(action)} className="flex flex-1 flex-col">
      <div className="flex-1 space-y-5 p-6">
        <FormError message={state?.error} />
        <input type="hidden" name="id" value={sub.id} />
        <Field label="Sub-source name" name="name" error={state?.fieldErrors?.name} required>
          <input id="name" name="name" defaultValue={sub.name} className="input" />
        </Field>
        <Field
          label="i-CROP Sub-source"
          name="icropSubSourceCode"
          error={state?.fieldErrors?.icropSubSourceCode}
          hint={parentIcropSourceCode
            ? `Matches i-CROP's Source2 dropdown (#Source2ListId) under ${parentIcropLabel ?? parentIcropSourceCode}.`
            : "Map the parent source to an i-CROP Mode/Source first — sub-source options cascade on that."}
        >
          <select
            id="icropSubSourceCode"
            name="icropSubSourceCode"
            defaultValue={sub.icropSubSourceCode ?? ""}
            className="input"
            disabled={!parentIcropSourceCode}
          >
            <option value="">Not mapped</option>
            {subOptions.map((o) => (
              <option key={o.value} value={o.value}>{o.label} ({o.value})</option>
            ))}
          </select>
        </Field>
        <div>
          <button
            type="button"
            disabled={pendingToggle}
            onClick={() => startToggle(async () => { await setSubSourceActive(sub.id, !sub.isActive); router.refresh(); onDone(sub.isActive ? "Sub-source deactivated" : "Sub-source activated"); })}
            className={`text-sm font-medium ${sub.isActive ? "text-red-600 hover:text-red-700" : "text-emerald-700 hover:text-emerald-800"}`}
          >
            {sub.isActive ? "Deactivate" : "Activate"} this sub-source
          </button>
        </div>
      </div>
      <DrawerFooter onCancel={() => onDone()} pending={pending} submitLabel="Save" />
    </form>
  );
}

export function SubSourceEditButton({
  sub, parentIcropSourceCode, parentIcropLabel, mappedLabel: _mappedLabel, children,
}: {
  sub: SubSourceInput;
  parentIcropSourceCode: string | null;
  parentIcropLabel: string | null;
  mappedLabel: string | null;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const t = useToast();
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        title="Edit sub-source"
        className="cursor-pointer hover:brightness-95"
      >
        {children}
      </button>
      {open && (
        <Drawer title="Edit sub-source" subtitle={sub.name} onClose={() => setOpen(false)}>
          <SubSourceEditForm
            sub={sub}
            parentIcropSourceCode={parentIcropSourceCode}
            parentIcropLabel={parentIcropLabel}
            onDone={(m) => { setOpen(false); if (m) t.setToast(m); }}
          />
        </Drawer>
      )}
      {t.node}
    </>
  );
}

function SubSourcesForm({ sourceId, onDone }: { sourceId: string; onDone: (m?: string) => void }) {
  const [state, action, pending] = useActionState<FormState, FormData>(addSubSources, undefined);
  useEffect(() => {
    if (state?.ok) onDone(state.message);
  }, [state, onDone]);
  return (
    <form onSubmit={submitKeepingValues(action)} className="flex flex-1 flex-col">
      <div className="flex-1 space-y-5 p-6">
        <input type="hidden" name="sourceId" value={sourceId} />
        <Field label="Sub-sources" name="names" error={state?.fieldErrors?.names} hint="One per line, or separated by commas. Map each to an i-CROP sub-source afterwards by clicking the chip." required>
          <textarea id="names" name="names" rows={6} className="input" placeholder={"GOOGLE\nCARWALE\nCARDEKHO"} />
        </Field>
      </div>
      <DrawerFooter onCancel={() => onDone()} pending={pending} submitLabel="Add sub-sources" />
    </form>
  );
}

export function AddSubSourcesButton({ sourceId, sourceName }: { sourceId: string; sourceName: string }) {
  const [open, setOpen] = useState(false);
  const t = useToast();
  return (
    <>
      <button onClick={() => setOpen(true)} className="cursor-pointer rounded-full border border-dashed border-brand-300 px-3 py-1 text-xs font-medium text-brand-600 hover:bg-brand-50">
        + Add sub-sources
      </button>
      {open && (
        <Drawer title="Add sub-sources" subtitle={sourceName} onClose={() => setOpen(false)}>
          <SubSourcesForm sourceId={sourceId} onDone={(m) => { setOpen(false); if (m) t.setToast(m); }} />
        </Drawer>
      )}
      {t.node}
    </>
  );
}
