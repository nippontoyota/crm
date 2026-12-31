"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus } from "lucide-react";
import { Drawer, DrawerFooter, Field, FormError, Toast, submitKeepingValues, type FormState } from "@/components/ui";
import { addMarketingSubCategories, saveMarketingCategory, setMarketingCategoryActive, setMarketingSubCategoryActive } from "../actions";

function useToast() {
  const [toast, setToast] = useState<string | null>(null);
  return { setToast, node: toast && <Toast message={toast} onDone={() => setToast(null)} /> };
}

function CategoryForm({ category, onDone }: { category?: { id: string; name: string }; onDone: (m?: string) => void }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveMarketingCategory, undefined);
  useEffect(() => {
    if (state?.ok) onDone(state.message);
  }, [state, onDone]);
  return (
    <form onSubmit={submitKeepingValues(action)} className="flex flex-1 flex-col">
      <div className="flex-1 space-y-5 p-6">
        <FormError message={state?.error} />
        {category && <input type="hidden" name="id" value={category.id} />}
        <Field label="Category name" name="name" error={state?.fieldErrors?.name} required>
          <input id="name" name="name" defaultValue={category?.name} className="input" placeholder="e.g. Display" />
        </Field>
      </div>
      <DrawerFooter onCancel={() => onDone()} pending={pending} submitLabel={category ? "Save" : "Add category"} />
    </form>
  );
}

export function CategoryButton({ category }: { category?: { id: string; name: string } }) {
  const [open, setOpen] = useState(false);
  const t = useToast();
  return (
    <>
      {category ? (
        <button onClick={() => setOpen(true)} className="btn-secondary px-3 py-1.5" aria-label={`Rename ${category.name}`}>
          <Pencil size={14} />
        </button>
      ) : (
        <button onClick={() => setOpen(true)} className="btn-primary"><Plus size={16} /> Add category</button>
      )}
      {open && (
        <Drawer title={category ? "Rename category" : "Add category"} onClose={() => setOpen(false)}>
          <CategoryForm category={category} onDone={(m) => { setOpen(false); if (m) t.setToast(m); }} />
        </Drawer>
      )}
      {t.node}
    </>
  );
}

export function CategoryToggle({ id, isActive }: { id: string; isActive: boolean }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <button
      disabled={pending}
      onClick={() => start(async () => { await setMarketingCategoryActive(id, !isActive); router.refresh(); })}
      className={`btn-secondary px-3 py-1.5 ${isActive ? "text-red-600" : "text-emerald-700"}`}
    >
      {isActive ? "Deactivate" : "Activate"}
    </button>
  );
}

export function SubCategoryChip({ id, name, isActive }: { id: string; name: string; isActive: boolean }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <button
      disabled={pending}
      title={isActive ? "Click to deactivate" : "Click to activate"}
      onClick={() => start(async () => { await setMarketingSubCategoryActive(id, !isActive); router.refresh(); })}
      className={`cursor-pointer rounded-full border px-3 py-1 text-xs font-medium ${
        isActive ? "border-slate-300 bg-white text-slate-700 hover:border-red-300" : "border-dashed border-slate-300 text-slate-400 line-through"
      }`}
    >
      {name}
    </button>
  );
}

function SubCategoriesForm({ categoryId, onDone }: { categoryId: string; onDone: (m?: string) => void }) {
  const [state, action, pending] = useActionState<FormState, FormData>(addMarketingSubCategories, undefined);
  useEffect(() => {
    if (state?.ok) onDone(state.message);
  }, [state, onDone]);
  return (
    <form onSubmit={submitKeepingValues(action)} className="flex flex-1 flex-col">
      <div className="flex-1 space-y-5 p-6">
        <input type="hidden" name="categoryId" value={categoryId} />
        <Field label="Sub-categories" name="names" error={state?.fieldErrors?.names} hint="One per line, or separated by commas." required>
          <textarea id="names" name="names" rows={6} className="input" placeholder={"Mall Display\nBank Display\nPetrol Pump display"} />
        </Field>
      </div>
      <DrawerFooter onCancel={() => onDone()} pending={pending} submitLabel="Add sub-categories" />
    </form>
  );
}

export function AddSubCategoriesButton({ categoryId, categoryName }: { categoryId: string; categoryName: string }) {
  const [open, setOpen] = useState(false);
  const t = useToast();
  return (
    <>
      <button onClick={() => setOpen(true)} className="cursor-pointer rounded-full border border-dashed border-brand-300 px-3 py-1 text-xs font-medium text-brand-600 hover:bg-brand-50">
        + Add sub-categories
      </button>
      {open && (
        <Drawer title="Add sub-categories" subtitle={categoryName} onClose={() => setOpen(false)}>
          <SubCategoriesForm categoryId={categoryId} onDone={(m) => { setOpen(false); if (m) t.setToast(m); }} />
        </Drawer>
      )}
      {t.node}
    </>
  );
}
