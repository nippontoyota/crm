"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { Field, FormError, Select, SubmitButton, submitKeepingValues, type FormState } from "@/components/ui";
import { SO_LEAD_SOURCES } from "@/lib/lead-options";
import type { QualifiedOptions } from "@/lib/lead-form-options";
import { addLead } from "../actions";
import { QualifiedFields } from "../qualified-fields";

type MarketingCategoryOption = {
  id: string;
  name: string;
  subCategories: { id: string; name: string }[];
};

type MarketingPlanOption = {
  id: string;
  t3drId: string;
  subCategoryId: string;
  categoryId: string;
};

type DbSourceOption = {
  id: string;
  name: string;
  subSources: { id: string; name: string }[];
};

export function AddLeadForm({
  role, options, cacs, subSourceCounts = {}, today, cancelHref = "/leads", marketingCategories = [], marketingPlans = [], dbSources = [],
}: { role: string; options: QualifiedOptions; cacs: { id: string; name: string }[]; subSourceCounts?: Record<string, number>; today: string; cancelHref?: string; marketingCategories?: MarketingCategoryOption[]; marketingPlans?: MarketingPlanOption[]; dbSources?: DbSourceOption[] }) {
  const [state, action, pending] = useActionState<FormState, FormData>(addLead, undefined);
  const [source, setSource] = useState<string>(dbSources[0]?.name ?? "");
  const [marketingCategoryId, setMarketingCategoryId] = useState<string>("");
  const [marketingSubCategoryId, setMarketingSubCategoryId] = useState<string>("");
  const fe = state?.fieldErrors ?? {};
  const hasErrors = Object.keys(fe).length > 0;
  const isSo = role === "SALES_OFFICER";
  const isMarketing = role === "MARKETING_AGENT";
  // CAC and Sales Officers add leads they have already spoken to, so they answer the qualification questions.
  const isCac = role === "CAC" || isSo;
  const marketingSubOptions = marketingCategories.find((c) => c.id === marketingCategoryId)?.subCategories ?? [];
  const matchingPlans = marketingSubCategoryId
    ? marketingPlans.filter((p) => p.subCategoryId === marketingSubCategoryId)
    : [];

  return (
    <form onSubmit={submitKeepingValues(action)} className="mt-6 space-y-6">
      <FormError message={state?.error ?? (hasErrors ? "Please fill in the highlighted fields." : undefined)} />

      <div className="card space-y-4 p-6">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-400">Customer</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {/* CAC / Sales Officer / Admin capture Title + First + Last below in Customer Detail; only Marketing Agents need this field. */}
          {isMarketing && (
            <Field label="Customer name" name="name" error={fe.name} required>
              <input id="name" name="name" className="input" />
            </Field>
          )}
          <Field label="Mobile number" name="phone" error={fe.phone} required>
            <input id="phone" name="phone" type="tel" inputMode="tel" className="input" placeholder="98765 43210" />
          </Field>
          {!isMarketing && (
            <Field label="Email" name="email" error={fe.email}>
              <input id="email" name="email" type="email" className="input" />
            </Field>
          )}
          <Field label="City" name="city" error={fe.city}>
            <input id="city" name="city" className="input" />
          </Field>
          {isMarketing ? (
            <>
              <input type="hidden" name="source" value="Marketing Agent" />
              <Field label="Category" name="marketingCategoryId" error={fe.marketingCategoryId} required>
                <select
                  id="marketingCategoryId"
                  name="marketingCategoryId"
                  value={marketingCategoryId}
                  onChange={(e) => setMarketingCategoryId(e.target.value)}
                  className="input"
                  required
                >
                  <option value="">Select category</option>
                  {marketingCategories.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </Field>
              <Field label="Sub-category" name="marketingSubCategoryId" error={fe.marketingSubCategoryId} required>
                <select
                  id="marketingSubCategoryId"
                  name="marketingSubCategoryId"
                  value={marketingSubCategoryId}
                  onChange={(e) => setMarketingSubCategoryId(e.target.value)}
                  className="input"
                  disabled={!marketingCategoryId}
                  required
                >
                  <option value="">{marketingCategoryId ? "Select sub-category" : "Pick a category first"}</option>
                  {marketingSubOptions.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </Field>
              {marketingSubCategoryId && (
                <Field
                  label="T3DR ID"
                  name="marketingPlanId"
                  error={fe.marketingPlanId}
                  hint={matchingPlans.length === 0
                    ? "No active plan today for this sub-category. Ask your Marketing Branch Head to add one."
                    : undefined}
                >
                  <select id="marketingPlanId" name="marketingPlanId" defaultValue="" className="input" disabled={matchingPlans.length === 0}>
                    <option value="">{matchingPlans.length === 0 ? "No active plan today" : "Select T3DR ID (optional)"}</option>
                    {matchingPlans.map((p) => (
                      <option key={p.id} value={p.id}>{p.t3drId}</option>
                    ))}
                  </select>
                </Field>
              )}
            </>
          ) : (
            <Field label="Lead source" name="source" error={fe.source} required>
              {isSo ? (
                <Select name="source" options={SO_LEAD_SOURCES} />
              ) : (
                <select
                  id="source"
                  name="source"
                  required
                  value={source}
                  onChange={event => setSource(event.target.value)}
                  className="input"
                >
                  {dbSources.length === 0 && <option value="">No sources configured — ask Admin to add them under Settings → Sources</option>}
                  {dbSources.map(item => <option key={item.id} value={item.name}>{item.name}</option>)}
                </select>
              )}
            </Field>
          )}
          {role !== "MARKETING_AGENT" && !isSo && (() => {
            const current = dbSources.find(s => s.name === source);
            if (!current || current.subSources.length === 0) return null;
            return (
              <Field label="Sub-source" name="leadSubSource" error={fe.leadSubSource} required>
                <select id="leadSubSource" name="leadSubSource" required defaultValue="" className="input">
                  <option value="">Select sub-source</option>
                  {current.subSources.map(sub => (
                    <option key={sub.id} value={sub.name}>
                      {sub.name}{subSourceCounts[sub.name] != null ? ` · ${subSourceCounts[sub.name]}` : ""}
                    </option>
                  ))}
                </select>
                {source === "Tele-in" && <p className="mt-1 text-xs text-slate-500">Counts are from the most recent Excel upload.</p>}
              </Field>
            );
          })()}
          {!isCac && (
            <Field label="Interested model" name="modelId" error={fe.modelId}>
              <Select name="modelId" options={options.models.map((m) => ({ value: m.id, label: m.name }))} placeholder="Not known" />
            </Field>
          )}
        </div>
        {!isCac && (
          <Field label="Remarks" name="enquiryNote" error={fe.enquiryNote}>
            <textarea id="enquiryNote" name="enquiryNote" rows={3} className="input" placeholder="What the customer asked about" />
          </Field>
        )}
        {(role === "ADMIN" || role === "SUB_ADMIN") && (
          <Field label="Assign to" name="assignTo">
            <select id="assignTo" name="assignTo" defaultValue="round_robin" className="input sm:w-1/2">
              <option value="round_robin">Round robin (next CAC in turn)</option>
              <option value="none">Leave unassigned</option>
              {cacs.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </Field>
        )}
      </div>

      {isCac && (
        <div className="card p-6">
          <QualifiedFields options={options} errors={fe} today={today} handOver={!isSo} />
        </div>
      )}

      <div className="flex justify-end gap-3">
        <Link href={cancelHref} className="btn-secondary">Cancel</Link>
        <SubmitButton pending={pending}>{isSo ? "Save lead" : isCac ? "Save qualified lead" : "Add lead"}</SubmitButton>
      </div>
    </form>
  );
}
