/** Shown straight away while the next page loads, so a click never looks ignored. */
export default function Loading() {
  return (
    <div className="animate-pulse" aria-busy="true" aria-label="Loading">
      <div className="h-5 w-48 rounded bg-slate-200" />
      <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        {Array.from({ length: 5 }, (_, i) => (
          <div key={i} className="card h-24" />
        ))}
      </div>
      <div className="card mt-4 h-72" />
    </div>
  );
}
