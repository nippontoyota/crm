"use client";

import { useActionState, useState } from "react";
import { useRouter } from "next/navigation";
import { Field, FormError, SubmitButton, Toast, submitKeepingValues, type FormState } from "@/components/ui";
import { saveMarketingPlan } from "./actions";

type Category = { id: string; name: string; subCategories: { id: string; name: string }[] };

export function PlanForm({ categories, today }: { categories: Category[]; today: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveMarketingPlan, undefined);
  const [categoryId, setCategoryId] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  const router = useRouter();
  const fe = state?.fieldErrors ?? {};
  const subs = categories.find((c) => c.id === categoryId)?.subCategories ?? [];

  async function wrapped(fd: FormData) {
    const prevOk = state?.ok ?? false;
    action(fd);
    void prevOk;
  }

  if (state?.ok && state.message && toast !== state.message) {
    setToast(state.message);
    router.refresh();
  }

  return (
    <form onSubmit={submitKeepingValues(wrapped)} className="mt-4 space-y-4">
      <FormError message={state?.error} />

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="From date" name="fromDate" error={fe.fromDate} required>
          <input id="fromDate" name="fromDate" type="date" defaultValue={today} max="9999-12-31" className="input" />
        </Field>
        <Field label="To date" name="toDate" error={fe.toDate} required>
          <input id="toDate" name="toDate" type="date" defaultValue={today} max="9999-12-31" className="input" />
        </Field>
        <Field label="Category" name="categoryId" error={fe.categoryId} required>
          <select id="categoryId" name="categoryId" value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className="input" required>
            <option value="">Select category</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </Field>
        <Field label="Sub-category" name="subCategoryId" error={fe.subCategoryId} required>
          <select id="subCategoryId" name="subCategoryId" className="input" disabled={!categoryId} required>
            <option value="">{categoryId ? "Select sub-category" : "Pick a category first"}</option>
            {subs.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </Field>
        <Field label="T3DR ID" name="t3drId" error={fe.t3drId} required>
          <input id="t3drId" name="t3drId" className="input" placeholder="e.g. T3DR-2026-0001" />
        </Field>
        <Field label="Budget (₹)" name="budget" error={fe.budget} required>
          <input id="budget" name="budget" type="number" step="0.01" min="0" defaultValue="0" className="input" />
        </Field>
        <Field label="TKM Share (₹)" name="tkmShare" error={fe.tkmShare} required>
          <input id="tkmShare" name="tkmShare" type="number" step="0.01" min="0" defaultValue="0" className="input" />
        </Field>
        <Field label="Nippon Share (₹)" name="nipponShare" error={fe.nipponShare} required>
          <input id="nipponShare" name="nipponShare" type="number" step="0.01" min="0" defaultValue="0" className="input" />
        </Field>
      </div>

      <div className="flex justify-end">
        <SubmitButton pending={pending}>Save plan</SubmitButton>
      </div>

      {toast && <Toast message={toast} onDone={() => setToast(null)} />}
    </form>
  );
}
