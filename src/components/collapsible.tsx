"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";

/**
 * Click-to-expand section. React owns the open state (unlike a native <details>, whose `open`
 * attribute the browser changes itself, which breaks hydration if toggled before React loads).
 */
export function Collapsible({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="rounded-lg border border-slate-200">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex w-full cursor-pointer items-center gap-2 px-3 py-2 text-left text-sm font-medium text-slate-700 hover:bg-slate-50"
      >
        <ChevronDown size={16} className={`text-slate-400 transition-transform ${open ? "rotate-180" : ""}`} />
        {title}
        {hint && <span className="truncate font-normal text-slate-400">{hint}</span>}
      </button>
      {open && <div className="border-t border-slate-200 p-3">{children}</div>}
    </div>
  );
}
