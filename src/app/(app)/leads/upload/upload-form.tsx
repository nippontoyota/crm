"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { CheckCircle2, Download, FileSpreadsheet } from "lucide-react";
import { ChoiceGroup, Field, FormError, SubmitButton, submitKeepingValues } from "@/components/ui";
import { uploadLeads, type UploadResult } from "../actions";

const MODES = ["Round robin", "Assign all to one CAC", "Leave unassigned"] as const;
const MODE_VALUE: Record<string, string> = { "Round robin": "round_robin", "Assign all to one CAC": "cac", "Leave unassigned": "none" };

export function UploadForm({ cacs }: { cacs: { id: string; name: string }[] }) {
  const [state, action, pending] = useActionState<UploadResult | undefined, FormData>(uploadLeads, undefined);
  const [mode, setMode] = useState<string>("Round robin");
  const [fileName, setFileName] = useState("");

  return (
    <div className="mt-6 space-y-6">
      {state?.ok && (
        <div className="card border-emerald-200 p-5">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 text-emerald-600" size={20} />
            <div className="flex-1">
              <p className="font-medium">
                {state.created} of {state.totalRows} leads created
                {state.unassigned ? " (unassigned)" : ""}
              </p>
              <p className="mt-1 text-sm text-slate-600">
                {state.duplicates ? `${state.duplicates} look like duplicates (same phone as an earlier lead) and are flagged for the CAC. ` : ""}
                {state.failed?.length ? `${state.failed.length} rows were skipped.` : ""}
              </p>
              {!!state.failed?.length && (
                <ul className="mt-3 max-h-48 space-y-1 overflow-y-auto rounded-lg bg-red-50 p-3 text-xs text-red-700">
                  {state.failed.map((f) => (
                    <li key={f.row}>Row {f.row}: {f.reason}</li>
                  ))}
                </ul>
              )}
              <Link href={state.unassigned ? "/leads?cac=none" : "/leads"} className="mt-3 inline-block text-sm font-medium text-brand-600 hover:underline">
                View leads →
              </Link>
            </div>
          </div>
        </div>
      )}

      <form
        onSubmit={submitKeepingValues((fd) => {
          fd.set("mode", MODE_VALUE[mode]);
          action(fd);
        })}
        className="card space-y-6 p-6"
      >
        <FormError message={state?.error} />

        <div>
          <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 px-6 py-10 text-center hover:border-brand-400 hover:bg-brand-50/30">
            <FileSpreadsheet className="text-slate-400" size={32} />
            <span className="mt-3 text-sm font-medium">{fileName || "Click to choose an Excel file"}</span>
            <span className="mt-1 text-xs text-slate-500">.xlsx, up to 5,000 rows</span>
            <input type="file" name="file" accept=".xlsx" className="sr-only" onChange={(e) => setFileName(e.target.files?.[0]?.name ?? "")} />
          </label>
          <p className="mt-3 text-xs text-slate-500">
            Columns: <b>Name</b> and <b>Phone</b> (required), Email, City, Source, Model, Campaign, Remarks.{" "}
            <a href="/api/leads/template" className="inline-flex items-center gap-1 font-medium text-brand-600 hover:underline">
              <Download size={12} /> Download template
            </a>
          </p>
        </div>

        <Field label="How should these leads be shared?" name="mode">
          <ChoiceGroup name="modeChoice" options={MODES} value={mode} onChange={setMode} />
          <p className="mt-2 text-xs text-slate-500">
            {mode === "Round robin" && "Leads are dealt out one by one to every active CAC, continuing from where the last batch stopped."}
            {mode === "Assign all to one CAC" && "Every lead in this file goes to the CAC you pick."}
            {mode === "Leave unassigned" && "Leads are saved without a CAC. Assign them later from All Leads by selecting rows."}
          </p>
        </Field>

        {mode === "Assign all to one CAC" && (
          <Field label="CAC" name="cacId">
            <select id="cacId" name="cacId" className="input sm:w-1/2" defaultValue="">
              <option value="">Select…</option>
              {cacs.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </Field>
        )}

        <div className="flex justify-end">
          <SubmitButton pending={pending}>Upload leads</SubmitButton>
        </div>
      </form>
    </div>
  );
}
