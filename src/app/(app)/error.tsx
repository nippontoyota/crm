"use client";

import { useEffect } from "react";
import { AlertTriangle, RotateCw } from "lucide-react";

/** A file that no longer exists after a new version went live: only a full reload fixes it. */
const isStaleVersion = (e: Error) => e.name === "ChunkLoadError" || /Loading (CSS )?chunk|Failed to fetch dynamically imported module/i.test(e.message);

export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
    // Reload once for a stale version; the flag stops a reload loop if it keeps failing.
    if (!isStaleVersion(error)) return;
    try {
      if (sessionStorage.getItem("reloadedForNewVersion")) return;
      sessionStorage.setItem("reloadedForNewVersion", "1");
    } catch {
      return; // Storage blocked: leave it to the buttons rather than risk a reload loop.
    }
    window.location.reload();
  }, [error]);

  return (
    <div className="card mx-auto mt-10 max-w-md p-8 text-center">
      <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-amber-50 text-amber-600">
        <AlertTriangle size={24} />
      </span>
      <h1 className="mt-4 text-lg font-semibold">This page didn&apos;t load</h1>
      <p className="mt-1 text-sm text-slate-500">This is often a weak internet connection. Try again, or reload the page.</p>
      <div className="mt-6 flex justify-center gap-2">
        <button onClick={() => reset()} className="btn-primary">
          <RotateCw size={16} /> Try again
        </button>
        <button onClick={() => window.location.reload()} className="btn-secondary">Reload page</button>
      </div>
      {error.digest && <p className="mt-4 text-xs text-slate-400">Error code: {error.digest}</p>}
    </div>
  );
}
