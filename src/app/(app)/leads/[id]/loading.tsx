export default function LoadingLead() {
  return (
    <div role="status" className="mx-auto max-w-5xl">
      <p className="text-sm text-slate-600">Loading lead…</p>
      <div aria-hidden className="card mt-3 space-y-4 p-4">
        <div className="h-6 w-48 rounded bg-slate-100" />
        <div className="h-4 w-2/3 rounded bg-slate-100" />
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {Array.from({ length: 5 }, (_, i) => <div key={i} className="h-14 rounded-lg bg-slate-50" />)}
        </div>
      </div>
    </div>
  );
}
