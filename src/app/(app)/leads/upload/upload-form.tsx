"use client";

import Link from "next/link";
import { useActionState, useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, Download, FileSpreadsheet, Plus, Trash2 } from "lucide-react";
import { ChoiceGroup, Field, FormError, SubmitButton, submitKeepingValues } from "@/components/ui";
import { leadSourceLabel, TELE_IN_SUB_SOURCES } from "@/lib/lead-options";
import { previewUploadLeads, uploadLeads, type UploadPreviewResult, type UploadResult } from "../actions";

const MODES = ["Round robin", "Equal distribution", "Assign by source", "Assign all to one CAC", "Leave unassigned"] as const;
const MODE_VALUE: Record<string, string> = {
  "Round robin": "round_robin", "Equal distribution": "equal_distribution", "Assign by source": "by_source",
  "Assign all to one CAC": "cac", "Leave unassigned": "none",
};
type SourceMapping = { source: string; leadSubSources: string[]; cacIds: string[] };
const PAGE_SIZE = 20;

export function UploadForm({ cacs, subSourceCounts }: { cacs: { id: string; name: string }[]; subSourceCounts: Record<string, number> }) {
  const [preview, previewAction, previewPending] = useActionState<UploadPreviewResult | undefined, FormData>(previewUploadLeads, undefined);
  const [result, uploadAction, uploadPending] = useActionState<UploadResult | undefined, FormData>(uploadLeads, undefined);
  const [mode, setMode] = useState<string>("Round robin");
  const [fileName, setFileName] = useState("");
  const [previewToken, setPreviewToken] = useState("");
  const [includeUnassigned, setIncludeUnassigned] = useState(false);
  const [page, setPage] = useState(1);
  const [previewTab, setPreviewTab] = useState<"all" | "duplicates">("all");
  const [duplicateDecisions, setDuplicateDecisions] = useState<Record<number, "accept" | "reject">>({});
  const [poolCacIds, setPoolCacIds] = useState<string[]>([]);
  const [sourceMappings, setSourceMappings] = useState<SourceMapping[]>([{ source: "", leadSubSources: [], cacIds: [] }]);
  const [fallbackCacId, setFallbackCacId] = useState("");
  const activePreview = preview?.ok && preview.previewToken === previewToken ? preview : undefined;
  const visibleRows = useMemo(() => activePreview?.rows ?? [], [activePreview]);
  const duplicateRows = useMemo(() => visibleRows.filter(row => row.duplicateMatch && !row.existingLeadId), [visibleRows]);
  const shownRows = previewTab === "duplicates" ? duplicateRows : visibleRows;
  const visibleSubSourceCounts = useMemo(() => {
    if (!activePreview) return subSourceCounts;
    const counts = Object.fromEntries(TELE_IN_SUB_SOURCES.map(source => [source, 0])) as Record<string, number>;
    for (const row of activePreview.rows ?? []) {
      if (row.existingLeadId) continue;
      const subSource = row.input.leadSubSource;
      if (subSource && Object.hasOwn(counts, subSource)) counts[subSource]++;
    }
    return counts;
  }, [activePreview, subSourceCounts]);
  // Source names + sub-source names actually present in the uploaded file (ignore rows that match an existing lead).
  const fileSources = useMemo(() => {
    const map = new Map<string, { count: number; subSources: Map<string, number> }>();
    for (const row of activePreview?.rows ?? []) {
      if (row.existingLeadId) continue;
      const src = row.input.source?.trim();
      if (!src) continue;
      let entry = map.get(src);
      if (!entry) { entry = { count: 0, subSources: new Map() }; map.set(src, entry); }
      entry.count++;
      const sub = row.input.leadSubSource?.trim();
      if (sub) entry.subSources.set(sub, (entry.subSources.get(sub) ?? 0) + 1);
    }
    return map;
  }, [activePreview]);
  const previewSourceOptions = useMemo(
    () => [...fileSources.entries()].map(([source, info]) => ({ source, count: info.count })).sort((a, b) => a.source.localeCompare(b.source)),
    [fileSources],
  );
  const pages = Math.max(1, Math.ceil(shownRows.length / PAGE_SIZE));
  const pageRows = shownRows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const missingDuplicateDecisions = duplicateRows.filter(row => !duplicateDecisions[row.row]).length;
  const acceptedDuplicateCount = duplicateRows.filter(row => duplicateDecisions[row.row] === "accept").length;
  const rejectedDuplicateCount = duplicateRows.filter(row => duplicateDecisions[row.row] === "reject").length;
  const rowsToCreate = visibleRows.filter(row => !row.existingLeadId && (!row.duplicateMatch || duplicateDecisions[row.row] === "accept")).length;
  const toggleId = (selected: string[], id: string, checked: boolean) => checked ? [...selected, id] : selected.filter(value => value !== id);

  const submit = submitKeepingValues((fd) => {
    fd.set("includeUnassigned", includeUnassigned ? "true" : "false");
    if (!activePreview) {
      const token = crypto.randomUUID();
      setPreviewToken(token);
      fd.set("previewToken", token);
      previewAction(fd);
      return;
    }
    if (missingDuplicateDecisions) {
      setPreviewTab("duplicates");
      return;
    }
    fd.set("previewToken", activePreview.previewToken);
    fd.set("duplicateDecisions", JSON.stringify(duplicateDecisions));
    fd.set("duplicateSnapshot", JSON.stringify(Object.fromEntries(duplicateRows.map(row => [String(row.row), row.duplicateMatch!.key]))));
    fd.set("mode", MODE_VALUE[mode]);
    fd.set("poolCacIds", JSON.stringify(poolCacIds));
    fd.set("sourceMappings", JSON.stringify(sourceMappings));
    uploadAction(fd);
  });

  return (
    <div className="mt-6 space-y-6">
      {result?.ok && result.previewToken === previewToken && (
        <div className="card border-emerald-200 p-5">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 text-emerald-600" size={20} />
            <div className="flex-1">
              <p className="font-medium">{result.created} of {result.totalRows} uploaded leads created{result.unassigned ? " (unassigned)" : ""}</p>
              <p className="mt-1 text-sm text-slate-600">
                {result.assignedExisting ? `${result.assignedExisting} existing unassigned leads assigned. ` : ""}
              {result.duplicateAccepted ? `${result.duplicateAccepted} duplicate rows accepted. ` : ""}
              {result.duplicateRejected ? `${result.duplicateRejected} duplicate rows rejected and skipped. ` : ""}
                {result.blockedByDuplicatePolicy ? `${result.blockedByDuplicatePolicy} rows blocked by duplicate ownership rules. ` : ""}
                {result.duplicates ? `${result.duplicates} look like duplicates (same phone as an earlier lead) and are flagged for the CAC. ` : ""}
                {result.sourceAdjusted ? `Additional source recorded for ${result.sourceAdjusted} accepted duplicate${result.sourceAdjusted === 1 ? "" : "s"}. ` : ""}
                {result.failed?.length ? `${result.failed.length} rows were skipped.` : ""}
              </p>
              {!!result.failed?.length && <ul className="mt-3 max-h-48 space-y-1 overflow-y-auto rounded-lg bg-red-50 p-3 text-xs text-red-700">{result.failed.map(f => <li key={f.row}>Row {f.row}: {f.reason}</li>)}</ul>}
              <Link href={result.unassigned ? "/leads?cac=none" : "/leads"} className="mt-3 inline-block text-sm font-medium text-brand-600 hover:underline">View leads →</Link>
            </div>
          </div>
        </div>
      )}

      <form onSubmit={submit} className="card space-y-6 p-6">
        <FormError message={result?.error && result.previewToken === previewToken ? result.error : preview?.error && preview.previewToken === previewToken ? preview.error : undefined} />
        {result?.needsReview && result.previewToken === previewToken && <button type="button" className="btn-secondary" onClick={event => {
          const form = event.currentTarget.form;
          if (!form) return;
          const fd = new FormData(form);
          const token = crypto.randomUUID();
          setPreviewToken(token);
          setPage(1);
          setPreviewTab("duplicates");
          setDuplicateDecisions({});
          fd.set("includeUnassigned", includeUnassigned ? "true" : "false");
          fd.set("previewToken", token);
          previewAction(fd);
        }}>Refresh duplicate review</button>}
        <div>
          <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 px-6 py-10 text-center hover:border-brand-400 hover:bg-brand-50/30">
            <FileSpreadsheet className="text-slate-400" size={32} />
            <span className="mt-3 text-sm font-medium">{fileName || "Click to choose an Excel file"}</span>
            <span className="mt-1 text-xs text-slate-500">.xlsx, up to 5,000 rows</span>
            <input type="file" name="file" accept=".xlsx" className="sr-only" onChange={e => {
              setFileName(e.target.files?.[0]?.name ?? ""); setPreviewToken(""); setPage(1); setPreviewTab("all"); setDuplicateDecisions({});
            }} />
          </label>
          <p className="mt-3 text-xs text-slate-500">Columns: <b>Name</b>, <b>Phone</b>, <b>Source</b>, and <b>Sub-source</b>. If any admin-managed source is configured in Settings → Sources, rows whose Source or Sub-source don’t match get rejected in the preview with the reason.{" "}
            <a href="/api/leads/template" className="inline-flex items-center gap-1 font-medium text-brand-600 hover:underline"><Download size={12} /> Download template</a>
          </p>
          <label className="mt-4 flex w-fit cursor-pointer items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" checked={includeUnassigned} onChange={event => {
              setIncludeUnassigned(event.target.checked);
              setPreviewToken("");
              setPage(1);
              setPreviewTab("all");
              setDuplicateDecisions({});
            }} className="size-4 accent-brand-600" />
            Include existing unassigned leads in the preview
          </label>
        </div>

        {activePreview && <section className="space-y-3 rounded-lg border border-slate-200 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div><h2 className="font-semibold">Review parsed leads</h2><p className="text-sm text-slate-600">{rowsToCreate} ready to create · {activePreview.existingUnassignedCount ?? 0} existing unassigned · {activePreview.failed?.length ?? 0} need attention · {activePreview.totalRows} file rows</p>
              {!!activePreview.rows?.some(row => row.sourceAdjustedFrom) && <p className="mt-1 text-xs text-slate-500">Accepting a duplicate keeps its primary source and adds the uploaded source to its source history.</p>}
            </div>
            <span className="text-xs text-slate-500">{activePreview.fileName}</span>
          </div>
          {!!activePreview.failed?.length && <div className="rounded-md bg-amber-50 p-3 text-sm text-amber-800">{activePreview.failed.length} rows have missing or invalid required details and will be skipped if you continue.
            <ul className="mt-2 max-h-28 space-y-1 overflow-y-auto text-xs">{activePreview.failed.slice(0, 100).map(f => <li key={f.row}>Row {f.row}: {f.reason}</li>)}</ul>
          </div>}
          <div className="flex gap-1 border-b border-slate-200" role="tablist" aria-label="Upload preview rows">
            <button type="button" role="tab" aria-selected={previewTab === "all"} onClick={() => { setPreviewTab("all"); setPage(1); }} className={`-mb-px border-b-2 px-3 py-2 text-sm font-medium ${previewTab === "all" ? "border-brand-600 text-brand-700" : "border-transparent text-slate-500 hover:text-slate-800"}`}>
              All rows <span className="ml-1 tabular-nums">{visibleRows.length}</span>
            </button>
            <button type="button" role="tab" aria-selected={previewTab === "duplicates"} onClick={() => { setPreviewTab("duplicates"); setPage(1); }} className={`-mb-px border-b-2 px-3 py-2 text-sm font-medium ${previewTab === "duplicates" ? "border-brand-600 text-brand-700" : "border-transparent text-slate-500 hover:text-slate-800"}`}>
              Duplicate review <span className="ml-1 tabular-nums">{duplicateRows.length}</span>
            </button>
          </div>
          {previewTab === "duplicates" ? <div className="space-y-3">
            {duplicateRows.length === 0 ? <p className="rounded-md border border-slate-200 px-4 py-8 text-center text-sm text-slate-500">No phone matches found in this upload.</p> : pageRows.map(row => {
              const match = row.duplicateMatch!;
              const decision = duplicateDecisions[row.row];
              return <article key={`duplicate-${row.row}`} className="rounded-lg border border-slate-200 p-4">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-medium text-slate-800"><AlertTriangle size={16} className="text-amber-600" />Excel row {row.row} · {match.kind === "lead" ? `matches ${match.leadNo}` : `matches Excel row ${match.row}`}</div>
                  <span className={`text-xs font-medium ${decision === "accept" ? "text-emerald-700" : decision === "reject" ? "text-slate-600" : "text-amber-700"}`}>{decision === "accept" ? "Accepted" : decision === "reject" ? "Rejected" : "Decision needed"}</span>
                </div>
                <div className="grid gap-3 md:grid-cols-2">
                  <div className="rounded-md bg-slate-50 p-3">
                    <h3 className="mb-2 text-xs font-semibold text-slate-500">Uploaded row · Excel row {row.row}</h3>
                    <dl className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-x-2 gap-y-1 text-sm"><dt className="text-slate-500">Name</dt><dd className="text-slate-800">{row.input.name}</dd><dt className="text-slate-500">Phone</dt><dd className="text-slate-800">{row.input.phone}</dd><dt className="text-slate-500">Source</dt><dd className="text-slate-800">{leadSourceLabel(row.sourceAdjustedFrom ?? row.input.source, row.sourceAdjustedFrom ? row.sourceAdjustedSubSourceFrom : row.input.leadSubSource)}</dd><dt className="text-slate-500">City</dt><dd className="text-slate-800">{row.input.city || "—"}</dd><dt className="text-slate-500">Model</dt><dd className="text-slate-800">{row.modelName || "—"}</dd></dl>
                  </div>
                  <div className="rounded-md border border-slate-200 p-3">
                    <h3 className="mb-2 text-xs font-semibold text-slate-500">{match.kind === "lead" ? `Existing lead · ${match.leadNo}` : `Earlier upload row · Excel row ${match.row}`}</h3>
                    <dl className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-x-2 gap-y-1 text-sm"><dt className="text-slate-500">Name</dt><dd className="text-slate-800">{match.name}</dd><dt className="text-slate-500">Phone</dt><dd className="text-slate-800">{match.phone}</dd><dt className="text-slate-500">Source</dt><dd className="text-slate-800">{leadSourceLabel(match.source, match.leadSubSource, match.additionalSources)}</dd><dt className="text-slate-500">City</dt><dd className="text-slate-800">{match.city || "—"}</dd><dt className="text-slate-500">Model</dt><dd className="text-slate-800">{match.modelName || "—"}</dd>
                      {match.existingLeadOutcome && <><dt className="text-slate-500">Prior outcome</dt><dd className="font-medium text-slate-800">{match.existingLeadOutcome === "RETAILED" ? "Retailed" : "Lost"}</dd></>}
                      {match.kind === "lead" && <><dt className="text-slate-500">Created</dt><dd className="text-slate-800">{match.createdAt ? new Date(match.createdAt).toLocaleDateString("en-IN") : "—"}</dd><dt className="text-slate-500">CAC</dt><dd className="text-slate-800">{match.cacName || "—"}</dd><dt className="text-slate-500">Branch</dt><dd className="text-slate-800">{match.branchName || "—"}</dd><dt className="text-slate-500">Sales officer</dt><dd className="text-slate-800">{match.salesOfficerName || "—"}</dd></>}
                    </dl>
                  </div>
                </div>
                <div className="mt-3 flex justify-end gap-2">
                  <button type="button" aria-pressed={decision === "reject"} onClick={() => setDuplicateDecisions(current => ({ ...current, [row.row]: "reject" }))} className={`btn-secondary ${decision === "reject" ? "border-slate-400 bg-slate-100 text-slate-900" : ""}`}>Reject row</button>
                  <button type="button" aria-pressed={decision === "accept"} onClick={() => setDuplicateDecisions(current => ({ ...current, [row.row]: "accept" }))} className="btn-primary">Accept row</button>
                </div>
              </article>;
            })}
          </div> : <div className="overflow-x-auto rounded-md border border-slate-200">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-3 py-2">Excel row</th><th className="px-3 py-2">Name</th><th className="px-3 py-2">Phone</th><th className="px-3 py-2">Source</th><th className="px-3 py-2">Sub-source</th><th className="px-3 py-2">Model</th><th className="px-3 py-2">City</th></tr></thead>
              <tbody className="divide-y divide-slate-100">{pageRows.map(row => <tr key={row.existingLeadId ? `existing-${row.existingLeadId}` : `excel-${row.row}`}><td className="px-3 py-2 text-slate-500">{row.existingLeadId ? "Unassigned" : row.row}</td><td className="px-3 py-2"><span>{row.input.name}</span>{row.existingLeadId && <div className="mt-0.5 text-xs text-slate-500">Existing lead</div>}</td><td className="px-3 py-2">{row.input.phone}</td><td className="px-3 py-2">{leadSourceLabel(row.input.source, row.input.leadSubSource, row.input.additionalSources)}{row.sourceAdjustedFrom && <div className="mt-0.5 text-xs text-slate-500">Uploaded as {leadSourceLabel(row.sourceAdjustedFrom, row.sourceAdjustedSubSourceFrom)}</div>}</td><td className="px-3 py-2">{row.input.leadSubSource ?? "—"}</td><td className="px-3 py-2">{row.modelName ?? "—"}</td><td className="px-3 py-2">{row.input.city ?? "—"}</td></tr>)}</tbody>
            </table>
          </div>}
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-slate-500"><span>Showing {shownRows.length ? (page - 1) * PAGE_SIZE + 1 : 0}–{Math.min(page * PAGE_SIZE, shownRows.length)} of {shownRows.length}{previewTab === "duplicates" ? ` · ${acceptedDuplicateCount} accepted · ${rejectedDuplicateCount} rejected · ${missingDuplicateDecisions} need a decision` : ""}</span><div className="flex gap-2"><button type="button" className="btn-secondary px-3 py-1.5" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button><span className="self-center">{page} / {pages}</span><button type="button" className="btn-secondary px-3 py-1.5" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</button></div></div>
          {!!missingDuplicateDecisions && <p className="text-sm text-amber-800">Choose Accept or Reject for each duplicate before creating leads.</p>}
        </section>}

        {activePreview && <>
          <Field label="How should these leads be shared?" name="mode">
            <ChoiceGroup name="modeChoice" options={MODES} value={mode} onChange={setMode} />
            <p className="mt-2 text-xs text-slate-500">
              {mode === "Round robin" && "Leads are dealt out one by one to every active CAC, continuing from where the last batch stopped."}
              {mode === "Equal distribution" && "Split leads as evenly as possible across the CACs you select. Remainder assignments rotate across uploads."}
              {mode === "Assign by source" && "Map each source to a CAC pool. Sources without a pool go to the fallback CAC."}
              {mode === "Assign all to one CAC" && "Every lead in this file goes to the CAC you pick."}
              {mode === "Leave unassigned" && "Leads are saved without a CAC. Assign them later from All Leads by selecting rows."}
            </p>
          </Field>
          {mode === "Equal distribution" && <Field label="CAC pool" name="poolCacIds">{cacs.length ? <div className="grid gap-2 sm:grid-cols-2">{cacs.map(cac => <label key={cac.id} className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm"><input type="checkbox" checked={poolCacIds.includes(cac.id)} onChange={e => setPoolCacIds(v => toggleId(v, cac.id, e.target.checked))} className="size-4 shrink-0 accent-brand-600" />{cac.name}</label>)}</div> : <p className="text-sm text-amber-700">Add an active CAC before uploading with this mode.</p>}</Field>}
          {mode === "Assign by source" && <div className="space-y-4 rounded-lg border border-slate-200 p-4"><div><h3 className="text-sm font-medium text-slate-800">Source pools</h3><p className="mt-1 text-xs text-slate-500">Map a source (or a specific sub-source under it) to a CAC pool. Unmapped leads use the fallback CAC.</p></div>
            {sourceMappings.map((mapping, index) => {
              const info = mapping.source ? fileSources.get(mapping.source) : undefined;
              const subsInFile = info ? [...info.subSources.entries()].map(([name, count]) => ({ name, count })).sort((a, b) => a.name.localeCompare(b.name)) : [];
              const usedElsewhere = new Set(sourceMappings.flatMap((item, otherIndex) => otherIndex === index || item.source !== mapping.source ? [] : item.leadSubSources));
              const availableSubSources = subsInFile.filter(sub => !usedElsewhere.has(sub.name));
              return <div key={index} className="space-y-3 rounded-lg border border-slate-200 bg-slate-50/50 p-3">
              <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-[minmax(14rem,1fr)_2.5rem]">
                <Field label="Source type" name={`source-${index}`}>
                  <select value={mapping.source} onChange={event => setSourceMappings(current => current.map((item, i) => i === index ? { ...item, source: event.target.value, leadSubSources: [] } : item))} className="input w-full">
                    <option value="">Select source</option>
                    {previewSourceOptions.length === 0 && <option value="" disabled>Upload a file first</option>}
                    {previewSourceOptions.map(({ source, count }) => <option key={source} value={source}>{source} · {count}</option>)}
                  </select>
                </Field>
                <button type="button" onClick={() => setSourceMappings(current => current.filter((_, i) => i !== index))} disabled={sourceMappings.length === 1} className="btn-secondary flex size-10 items-center justify-center p-0" aria-label="Remove source mapping"><Trash2 size={16} /></button>
              </div>
              {mapping.source && subsInFile.length > 0 && <fieldset><legend className="mb-2 text-xs font-medium text-slate-600">Sub-sources · optional, select one or more to split this source</legend>
                {availableSubSources.length ? <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{availableSubSources.map(sub => <label key={sub.name} className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm">
                  <input type="checkbox" checked={mapping.leadSubSources.includes(sub.name)} onChange={event => setSourceMappings(current => current.map((item, i) => i === index ? { ...item, leadSubSources: toggleId(item.leadSubSources, sub.name, event.target.checked) } : item))} className="size-4 shrink-0 accent-brand-600" />
                  <span>{sub.name} <span className="text-slate-500">· {sub.count}</span></span>
                </label>)}</div> : <p className="text-sm text-slate-500">All sub-sources under {mapping.source} are already used by another pool.</p>}
                <p className="mt-2 text-xs text-slate-500">Leave empty to map every row of this source to the pool. Selected sub-sources are hidden from other pools of the same source.</p>
              </fieldset>}
              <fieldset><legend className="mb-2 text-xs font-medium text-slate-600">CAC pool</legend><div className="grid gap-2 sm:grid-cols-2">{cacs.map(cac => <label key={cac.id} className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"><input type="checkbox" checked={mapping.cacIds.includes(cac.id)} onChange={event => setSourceMappings(current => current.map((item, i) => i === index ? { ...item, cacIds: toggleId(item.cacIds, cac.id, event.target.checked) } : item))} className="size-4 shrink-0 accent-brand-600" />{cac.name}</label>)}</div></fieldset>
            </div>; })}
            <button type="button" onClick={() => setSourceMappings(v => [...v, { source: "", leadSubSources: [], cacIds: [] }])} className="btn-secondary"><Plus size={16} /> Add source pool</button>
            <Field label="Fallback CAC" name="fallbackCacId"><select name="fallbackCacId" value={fallbackCacId} onChange={e => setFallbackCacId(e.target.value)} className="input sm:w-1/2"><option value="">Select fallback CAC</option>{cacs.map(cac => <option key={cac.id} value={cac.id}>{cac.name}</option>)}</select></Field>
          </div>}
          {mode === "Assign all to one CAC" && <Field label="CAC" name="cacId"><select name="cacId" className="input sm:w-1/2" defaultValue=""><option value="">Select…</option>{cacs.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>}
        </>}

        <div className="flex justify-end"><SubmitButton pending={previewPending || uploadPending}>{activePreview
          ? (missingDuplicateDecisions ? `Review ${missingDuplicateDecisions} duplicate row${missingDuplicateDecisions === 1 ? "" : "s"}` : activePreview.existingUnassignedCount ? `Create ${rowsToCreate} · assign ${activePreview.existingUnassignedCount}` : `Create ${rowsToCreate} leads`)
          : "Preview leads"}</SubmitButton></div>
      </form>
    </div>
  );
}
