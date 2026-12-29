"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus } from "lucide-react";
import { Drawer, DrawerFooter, Field, FormError, Toast, submitKeepingValues, type FormState } from "@/components/ui";
import { saveBranch, saveCluster, setBranchActive, setBranchCluster } from "../actions";

type Branch = { id: string; name: string; city: string; cluster: string };
type Cluster = { id: string; name: string };

function BranchForm({ branch, clusters, onDone }: { branch?: Branch; clusters: string[]; onDone: (msg?: string) => void }) {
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
        <Field label="Cluster" name="cluster" error={fe.cluster} hint="Pick an existing cluster or type a new one." required>
          <input id="cluster" name="cluster" list="cluster-options" defaultValue={branch?.cluster} className="input" placeholder="e.g. Central Kerala" autoComplete="off" />
          <datalist id="cluster-options">
            {clusters.map((c) => <option key={c} value={c} />)}
          </datalist>
        </Field>
      </div>
      <DrawerFooter onCancel={() => onDone()} pending={pending} submitLabel={branch ? "Save" : "Add branch"} />
    </form>
  );
}

export function BranchButton({ branch, clusters }: { branch?: Branch; clusters: string[] }) {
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
          <BranchForm branch={branch} clusters={clusters} onDone={(m) => { setOpen(false); if (m) setToast(m); }} />
        </Drawer>
      )}
      {toast && <Toast message={toast} onDone={() => setToast(null)} />}
    </>
  );
}

export function BranchToggle({ id, isActive }: { id: string; isActive: boolean }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <button
      disabled={pending}
      onClick={() => start(async () => { await setBranchActive(id, !isActive); router.refresh(); })}
      className={`btn-secondary px-3 py-1.5 ${isActive ? "text-red-600" : "text-emerald-700"}`}
    >
      {isActive ? "Deactivate" : "Activate"}
    </button>
  );
}

/** Inline dropdown on each branch row — pick a cluster, "— no cluster —" to unmap, or open the Add cluster drawer. */
export function BranchClusterPicker({
  branchId, clusterId, clusters,
}: { branchId: string; clusterId: string | null; clusters: Cluster[] }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <select
      disabled={pending}
      value={clusterId ?? ""}
      onChange={(e) => {
        const next = e.target.value || null;
        start(async () => { await setBranchCluster(branchId, next); router.refresh(); });
      }}
      className={`input w-44 py-1.5 text-sm ${clusterId ? "" : "text-amber-600"}`}
    >
      <option value="">{clusterId ? "— no cluster —" : "Not set"}</option>
      {clusters.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
    </select>
  );
}

function ClusterForm({ cluster, onDone }: { cluster?: Cluster; onDone: (m?: string) => void }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveCluster, undefined);
  useEffect(() => {
    if (state?.ok) onDone(state.message);
  }, [state, onDone]);
  const fe = state?.fieldErrors ?? {};
  return (
    <form onSubmit={submitKeepingValues(action)} className="flex flex-1 flex-col">
      <div className="flex-1 space-y-5 p-6">
        <FormError message={state?.error} />
        {cluster && <input type="hidden" name="id" value={cluster.id} />}
        <Field label="Cluster name" name="name" error={fe.name} required>
          <input id="name" name="name" defaultValue={cluster?.name} className="input" placeholder="e.g. Central Kerala" />
        </Field>
      </div>
      <DrawerFooter onCancel={() => onDone()} pending={pending} submitLabel={cluster ? "Save" : "Add cluster"} />
    </form>
  );
}

export function ClusterButton({ cluster }: { cluster?: Cluster }) {
  const [open, setOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  return (
    <>
      {cluster ? (
        <button onClick={() => setOpen(true)} className="rounded-full p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700" aria-label={`Rename ${cluster.name}`}>
          <Pencil size={12} />
        </button>
      ) : (
        <button onClick={() => setOpen(true)} className="btn-secondary px-3 py-1.5"><Plus size={14} /> Add cluster</button>
      )}
      {open && (
        <Drawer title={cluster ? "Rename cluster" : "Add cluster"} onClose={() => setOpen(false)}>
          <ClusterForm cluster={cluster} onDone={(m) => { setOpen(false); if (m) setToast(m); }} />
        </Drawer>
      )}
      {toast && <Toast message={toast} onDone={() => setToast(null)} />}
    </>
  );
}
