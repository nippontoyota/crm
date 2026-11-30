"use client";

import { startTransition, useEffect } from "react";
import { createPortal } from "react-dom";
import { Loader2, X } from "lucide-react";

export type FormState =
  | { ok?: boolean; message?: string; error?: string; fieldErrors?: Record<string, string>; data?: unknown }
  | undefined;

/** Runs a form action without React's automatic form reset, so typed values survive validation errors. */
export function submitKeepingValues(action: (fd: FormData) => void) {
  return (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(() => action(fd));
  };
}

export function Toast({ message, onDone }: { message: string; onDone: () => void }) {
  useEffect(() => {
    const t = setTimeout(onDone, 3000);
    return () => clearTimeout(t);
  }, [onDone]);
  return createPortal(
    <div className="fixed bottom-6 right-6 z-50 rounded-lg bg-slate-900 px-4 py-3 text-sm text-white shadow-lg">{message}</div>,
    document.body,
  );
}

export function Drawer({
  title, subtitle, onClose, children, wide,
}: { title: string; subtitle?: string; onClose: () => void; children: React.ReactNode; wide?: boolean }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return createPortal(
    <div className="fixed inset-0 z-40">
      <div className="absolute inset-0 bg-slate-900/30" onClick={onClose} />
      <div className={`absolute inset-y-0 right-0 flex w-full flex-col bg-white shadow-xl ${wide ? "max-w-2xl" : "max-w-md"}`}>
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-slate-200 px-6">
          <div>
            <h2 className="font-semibold">{title}</h2>
            {subtitle && <p className="text-xs text-slate-500">{subtitle}</p>}
          </div>
          <button onClick={onClose} aria-label="Close" className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600">
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}

export function Field({
  label, name, error, hint, required, children, className,
}: { label: string; name: string; error?: string; hint?: string; required?: boolean; children: React.ReactNode; className?: string }) {
  return (
    <div className={className}>
      <label htmlFor={name} className="mb-1.5 block text-sm font-medium text-slate-700">
        {label}
        {required && <span className="ml-0.5 text-brand-600">*</span>}
      </label>
      {children}
      {error ? <p className="mt-1 text-xs text-red-600">{error}</p> : hint ? <p className="mt-1 text-xs text-slate-500">{hint}</p> : null}
    </div>
  );
}

export function Select({
  name, options, defaultValue, placeholder = "Select…", value, onChange, disabled,
}: {
  name: string;
  options: readonly (string | { value: string; label: string })[];
  defaultValue?: string;
  placeholder?: string;
  value?: string;
  onChange?: (v: string) => void;
  disabled?: boolean;
}) {
  return (
    <select
      id={name}
      name={name}
      className="input"
      disabled={disabled}
      {...(value !== undefined ? { value, onChange: (e) => onChange?.(e.target.value) } : { defaultValue: defaultValue ?? "" })}
    >
      <option value="">{placeholder}</option>
      {options.map((o) => {
        const opt = typeof o === "string" ? { value: o, label: o } : o;
        return (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        );
      })}
    </select>
  );
}

/** A row of pill buttons acting as a radio group. */
export function ChoiceGroup({
  name, options, value, onChange, defaultValue, columns,
}: {
  name: string;
  options: readonly string[];
  value?: string;
  onChange?: (v: string) => void;
  defaultValue?: string;
  columns?: number;
}) {
  return (
    <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${columns ?? Math.min(options.length, 3)}, minmax(0, 1fr))` }}>
      {options.map((o) => (
        <label
          key={o}
          className="flex cursor-pointer items-center justify-center rounded-lg border border-slate-300 px-2 py-2 text-center text-sm has-[:checked]:border-brand-500 has-[:checked]:bg-brand-50 has-[:checked]:font-medium has-[:checked]:text-brand-700 hover:bg-slate-50"
        >
          <input
            type="radio"
            name={name}
            value={o}
            className="sr-only"
            {...(value !== undefined ? { checked: value === o, onChange: () => onChange?.(o) } : { defaultChecked: defaultValue === o })}
          />
          {o}
        </label>
      ))}
    </div>
  );
}

export function FormError({ message }: { message?: string }) {
  if (!message) return null;
  return <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{message}</div>;
}

export function SubmitButton({ pending, children }: { pending: boolean; children: React.ReactNode }) {
  return (
    <button type="submit" disabled={pending} className="btn-primary">
      {pending && <Loader2 size={16} className="animate-spin" />}
      {children}
    </button>
  );
}

export function DrawerFooter({ onCancel, pending, submitLabel }: { onCancel: () => void; pending: boolean; submitLabel: string }) {
  return (
    <div className="flex shrink-0 justify-end gap-3 border-t border-slate-200 px-6 py-4">
      <button type="button" onClick={onCancel} className="btn-secondary">Cancel</button>
      <SubmitButton pending={pending}>{submitLabel}</SubmitButton>
    </div>
  );
}
