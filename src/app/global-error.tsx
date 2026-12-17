"use client";

/** Last-resort screen when even the page frame fails; replaces the browser's blank "Application error". */
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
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
