"use client";

import { useActionState, useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus } from "lucide-react";
import { Drawer, DrawerFooter, Field, FormError, Toast, submitKeepingValues, type FormState } from "@/components/ui";
import { ICROP_SOURCES } from "@/lib/icrop-sources";
import { addSubSources, saveSource, saveSubSource, setSourceActive, setSubSourceActive, syncIcropSources } from "../actions";

function SelectAllToggle({ name }: { name: string }) {
  return (
    <button
      type="button"
      onClick={(e) => {
        const form = (e.currentTarget as HTMLButtonElement).form;
        if (!form) return;
        const boxes = form.querySelectorAll<HTMLInputElement>(`input[type="checkbox"][name="${name}"]`);
        const allChecked = [...boxes].every((b) => b.checked);
        boxes.forEach((b) => { b.checked = !allChecked; });
      }}
      className="rounded-md px-2 py-0.5 text-xs font-medium text-brand-700 hover:bg-brand-50"
    >
      Select all / none
    </button>
  );
}

function useToast() {
  const [toast, setToast] = useState<string | null>(null);
  return { setToast, node: toast && <Toast message={toast} onDone={() => setToast(null)} /> };
}

type SourceInput = { id: string; name: string; icropSourceCode: string | null };

function SourceForm({
  source,
  existingSubSourceCodes = [],
  onDone,
}: {
  source?: SourceInput;
  existingSubSourceCodes?: string[];
  onDone: (m?: string) => void;
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveSource, undefined);
  const [icropSourceCode, setIcropSourceCode] = useState(source?.icropSourceCode ?? "");
  const [icropSubSourceCode, setIcropSubSourceCode] = useState("");
  useEffect(() => {
    if (state?.ok) onDone(state.message);
  }, [state, onDone]);

  const subOptions = useMemo(() => {
    if (!icropSourceCode) return [];
    const have = new Set(existingSubSourceCodes);
    return (ICROP_SOURCES.find((s) => s.value === icropSourceCode)?.subSources ?? []).filter((o) => !have.has(o.value));
  }, [icropSourceCode, existingSubSourceCodes]);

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
          <select
            id="icropSourceCode"
            name="icropSourceCode"
            value={icropSourceCode}
            onChange={(e) => {
              setIcropSourceCode(e.target.value);
              setIcropSubSourceCode("");
            }}
            className="input"
          >
            <option value="">Not mapped</option>
            {ICROP_SOURCES.map((s) => (
              <option key={s.value} value={s.value}>{s.label} ({s.value})</option>
            ))}
          </select>
        </Field>
        <Field
          label="i-CROP Sub-source"
          name="icropSubSourceCode"
          error={state?.fieldErrors?.icropSubSourceCode}
          hint={icropSourceCode
            ? "Select a sub-source for this source (Source → Sub-source selection). This adds/maps the selected sub-source when you save."
            : "Select an i-CROP Mode/Source first to see its sub-sources."}
        >
          <select
            id="icropSubSourceCode"
            name="icropSubSourceCode"
            value={icropSubSourceCode}
            onChange={(e) => setIcropSubSourceCode(e.target.value)}
            className="input"
            disabled={!icropSourceCode}
          >
            <option value="">{icropSourceCode ? "Select a sub-source (optional)…" : "Select a source first"}</option>
            {subOptions.map((o) => (
              <option key={o.value} value={o.value}>{o.label} ({o.value})</option>
            ))}
          </select>
        </Field>
      </div>
      <DrawerFooter onCancel={() => onDone()} pending={pending} submitLabel={source ? "Save" : "Add source"} />
    </form>
  );
}

export function SourceButton({ source, existingSubSourceCodes = [] }: { source?: SourceInput; existingSubSourceCodes?: string[] }) {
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
          <SourceForm source={source} existingSubSourceCodes={existingSubSourceCodes} onDone={(m) => { setOpen(false); if (m) t.setToast(m); }} />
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

function SubSourcesForm({
  sourceId,
  parentIcropSourceCode,
  existingIcropCodes,
  onDone,
}: {
  sourceId: string;
  parentIcropSourceCode: string | null;
  existingIcropCodes: string[];
  onDone: (m?: string) => void;
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(addSubSources, undefined);
  useEffect(() => {
    if (state?.ok) onDone(state.message);
  }, [state, onDone]);

  const options = useMemo(() => {
    if (!parentIcropSourceCode) return [];
    const have = new Set(existingIcropCodes);
    return (ICROP_SOURCES.find((s) => s.value === parentIcropSourceCode)?.subSources ?? []).filter((o) => !have.has(o.value));
  }, [parentIcropSourceCode, existingIcropCodes]);

  const mapped = !!parentIcropSourceCode;

  return (
    <form onSubmit={submitKeepingValues(action)} className="flex flex-1 flex-col">
      <div className="flex-1 space-y-5 p-6">
        <FormError message={state?.error} />
        <input type="hidden" name="sourceId" value={sourceId} />
        {mapped ? (
          <Field
            label="Sub-sources"
            name="icropSubSourceCodes"
            error={state?.fieldErrors?.names}
            hint="Tick every i-CROP sub-source you want to add under this source. Only sub-sources from this source's i-CROP Mode/Source are shown; already-added ones are hidden."
            required
          >
            {options.length > 0 ? (
              <div className="max-h-80 overflow-y-auto rounded-xl border border-slate-200 bg-white p-2">
                <div className="flex items-center justify-between px-2 pb-2 text-xs text-slate-500">
                  <span>{options.length} available</span>
                  <SelectAllToggle name="icropSubSourceCodes" />
                </div>
                <div className="grid gap-1 sm:grid-cols-2">
                  {options.map((o) => (
                    <label key={o.value} className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-slate-50">
                      <input type="checkbox" name="icropSubSourceCodes" value={o.value} className="size-4 accent-brand-600" />
                      <span className="flex-1">{o.label}</span>
                      <span className="text-[11px] text-slate-400">{o.value}</span>
                    </label>
                  ))}
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-600">
                All i-CROP sub-sources for this source are already added.
              </div>
            )}
          </Field>
        ) : (
          <Field
            label="Sub-sources"
            name="names"
            error={state?.fieldErrors?.names}
            hint="This source is not mapped to an i-CROP Mode/Source, so enter names manually (one per line or comma-separated). Map the parent source to get the i-CROP dropdown."
            required
          >
            <textarea id="names" name="names" rows={6} className="input" placeholder={"Referral Existing Customer\nReferral Friends/Relatives"} />
          </Field>
        )}
      </div>
      <DrawerFooter onCancel={() => onDone()} pending={pending || (mapped && options.length === 0)} submitLabel="Add sub-sources" />
    </form>
  );
}

export function AddSubSourcesButton({
  sourceId,
  sourceName,
  parentIcropSourceCode,
  existingIcropCodes,
}: {
  sourceId: string;
  sourceName: string;
  parentIcropSourceCode: string | null;
  existingIcropCodes: string[];
}) {
  const [open, setOpen] = useState(false);
  const t = useToast();
  return (
    <>
      <button onClick={() => setOpen(true)} className="cursor-pointer rounded-full border border-dashed border-brand-300 px-3 py-1 text-xs font-medium text-brand-600 hover:bg-brand-50">
        + Add sub-source
      </button>
      {open && (
        <Drawer title="Add sub-source" subtitle={sourceName} onClose={() => setOpen(false)}>
          <SubSourcesForm
            sourceId={sourceId}
            parentIcropSourceCode={parentIcropSourceCode}
            existingIcropCodes={existingIcropCodes}
            onDone={(m) => { setOpen(false); if (m) t.setToast(m); }}
          />
        </Drawer>
      )}
      {t.node}
    </>
  );
}

export function SyncIcropSourcesButton() {
  const [pending, start] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  const router = useRouter();
  return (
    <>
      <button
        disabled={pending}
        onClick={() => start(async () => {
          const res = await syncIcropSources();
          setMessage(res?.message ?? (res?.error ? `Sync failed: ${res.error}` : "Sync finished"));
          router.refresh();
        })}
        className="btn-secondary"
        title="Create/update sources and sub-sources to match the i-CROP activity-result catalog"
      >
        {pending ? "Syncing..." : "Sync i-CROP catalog"}
      </button>
      {message && <Toast message={message} onDone={() => setMessage(null)} />}
    </>
  );
}
