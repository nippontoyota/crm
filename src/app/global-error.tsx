"use client";

import { useEffect } from "react";

/** A file that no longer exists after a new version went live: only a full reload fixes it. */
const isStaleVersion = (e: Error) =>
  e.name === "ChunkLoadError" || /Loading (CSS )?chunk|Failed to fetch dynamically imported module/i.test(e.message);

/** Last-resort screen when even the page frame fails; replaces the browser's blank "Application error". */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    // After a new deploy the browser may still hold HTML pointing at JS chunks Vercel has replaced.
    // Force one reload; the flag stops a reload loop if the next build is also broken.
    if (!isStaleVersion(error)) return;
    try {
      if (sessionStorage.getItem("reloadedForNewVersion")) return;
      sessionStorage.setItem("reloadedForNewVersion", "1");
    } catch { return; }
    window.location.reload();
  }, [error]);

  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", background: "#f8fafc", color: "#0f172a", display: "grid", placeItems: "center", minHeight: "100vh", margin: 0 }}>
        <div style={{ textAlign: "center", padding: 24 }}>
          <h1 style={{ fontSize: 20, margin: 0 }}>Nippon CRM didn&apos;t load</h1>
          <p style={{ color: "#64748b", fontSize: 14 }}>This is often a weak internet connection.</p>
          <button onClick={() => window.location.reload()} style={{ background: "#c8102e", color: "#fff", border: 0, borderRadius: 8, padding: "8px 16px", fontSize: 14, cursor: "pointer" }}>
            Reload page
          </button>{" "}
          <button onClick={() => reset()} style={{ background: "#fff", border: "1px solid #cbd5e1", borderRadius: 8, padding: "8px 16px", fontSize: 14, cursor: "pointer" }}>
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
