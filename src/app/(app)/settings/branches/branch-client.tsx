"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { Pencil, Plus } from "lucide-react";
import { Drawer, DrawerFooter, Field, FormError, Toast, submitKeepingValues, type FormState } from "@/components/ui";
import { saveBranch, setBranchActive } from "../actions";

type Branch = { id: string; name: string; city: string };

function BranchForm({ branch, onDone }: { branch?: Branch; onDone: (msg?: string) => void }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveBranch, undefined);
  useEffect(() => {
    if (state?.ok) onDone(state.message);
  }, [state, onDone]);
  const fe = state?.fieldErrors ?? {};
  return (
    <form onSubmit={submitKeepingValues(action)} className="flex flex-1 flex-col">
      <div className="flex-1 space-y-5 p-6">
        <FormError message={state?.error} />
        {branch && <input type="hidden" name="id" value={branch.id} />}
        <Field label="Branch name" name="name" error={fe.name} required>
          <input id="name" name="name" defaultValue={branch?.name} className="input" placeholder="e.g. Kochi Showroom" />
        </Field>
        <Field label="City" name="city" error={fe.city}>
          <input id="city" name="city" defaultValue={branch?.city} className="input" placeholder="e.g. Kochi" />
        </Field>
      </div>
      <DrawerFooter onCancel={() => onDone()} pending={pending} submitLabel={branch ? "Save" : "Add branch"} />
    </form>
  );
}

export function BranchButton({ branch }: { branch?: Branch }) {
  const [open, setOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  return (
    <>
      {branch ? (
        <button onClick={() => setOpen(true)} className="btn-secondary px-3 py-1.5"><Pencil size={14} /> Edit</button>
      ) : (
        <button onClick={() => setOpen(true)} className="btn-primary"><Plus size={16} /> Add branch</button>
      )}
      {open && (
        <Drawer title={branch ? "Edit branch" : "Add branch"} onClose={() => setOpen(false)}>
          <BranchForm branch={branch} onDone={(m) => { setOpen(false); if (m) setToast(m); }} />
        </Drawer>
      )}
      {toast && <Toast message={toast} onDone={() => setToast(null)} />}
    </>
  );
}

export function BranchToggle({ id, isActive }: { id: string; isActive: boolean }) {
  const [pending, start] = useTransition();
  return (
    <button
      disabled={pending}
      onClick={() => start(() => setBranchActive(id, !isActive))}
      className={`btn-secondary px-3 py-1.5 ${isActive ? "text-red-600" : "text-emerald-700"}`}
    >
      {isActive ? "Deactivate" : "Activate"}
    </button>
  );
}
