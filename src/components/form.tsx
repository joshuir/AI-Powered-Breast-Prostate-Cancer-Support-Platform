"use client";
import { createContext, useActionState, useContext, useEffect, useId, useRef } from "react";
import type { FormState } from "@/app/actions";

const Ctx = createContext<{ state: FormState; pending: boolean }>({ state: {}, pending: false });
type Action = (s: FormState, f: FormData) => Promise<FormState>;

export function Form({ action, children, done, onDone, className = "space-y-5" }: { action: Action; children: React.ReactNode; done?: React.ReactNode; onDone?: () => void; className?: string }) {
  const [state, run, pending] = useActionState(action, {});
  const ref = useRef<HTMLFormElement>(null), end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (state.ok && onDone) { ref.current?.reset(); onDone(); }
    if (state.ok && done) end.current?.focus();
    else (ref.current?.querySelector('[aria-invalid="true"]') as HTMLElement | null)?.focus();
  }, [state, done]); // eslint-disable-line react-hooks/exhaustive-deps -- onDone is called once per result
  if (state.ok && done) return <div ref={end} tabIndex={-1} role="status" className="outline-none">{done}</div>;
  return (
    <Ctx.Provider value={{ state, pending }}>
      <form ref={ref} action={run} noValidate className={className}>
        {children}
        {state.message && <p role={state.ok ? "status" : "alert"} className={`rounded-ctl px-4 py-3 ${state.ok ? "bg-mist text-brand" : "bg-alert-tint text-alert"}`}>{state.message}</p>}
      </form>
    </Ctx.Provider>
  );
}
export function Submit({ children, className = "btn btn-main", ...p }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  const { pending } = useContext(Ctx);
  return <button className={className} disabled={pending} {...p}>{pending ? "Please wait" : children}</button>;
}
type FieldProps = { label: string; name: string; hint?: string; type?: string; rows?: number; options?: string[] | [string, string][] } & Omit<React.InputHTMLAttributes<HTMLInputElement>, "name">;
export function Field({ label, name, hint, type = "text", rows, options, ...p }: FieldProps) {
  const { state } = useContext(Ctx), id = useId(), err = state.errors?.[name];
  const common = { id, name, className: "input", defaultValue: state.values?.[name] ?? (p.defaultValue as string) ?? "", "aria-invalid": err ? true : undefined, "aria-describedby": [hint && `${id}-h`, err && `${id}-e`].filter(Boolean).join(" ") || undefined };
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block font-semibold">{label}</label>
      {hint && <p id={`${id}-h`} className="mb-2 text-[15px] text-soft">{hint}</p>}
      {rows ? <textarea {...common} rows={rows} className="input py-3" />
        : options ? <select {...common} key={common.defaultValue}>{[<option key="" value="">Choose one</option>, ...options.map((o) => { const [v, t] = typeof o === "string" ? [o, o] : o; return <option key={`o-${v}`} value={v}>{t}</option>; })]}</select>
        : <input {...p} {...common} type={type} />}
      {err && <p id={`${id}-e`} className="mt-1.5 font-semibold text-alert">{err}</p>}
    </div>
  );
}
export function Check({ name, children }: { name: string; children: React.ReactNode }) {
  const { state } = useContext(Ctx), id = useId(), err = state.errors?.[name];
  return (
    <div>
      <label htmlFor={id} className="flex cursor-pointer gap-3 py-1"><input id={id} name={name} type="checkbox" className="mt-1 size-5 shrink-0 accent-brand" aria-invalid={err ? true : undefined} aria-describedby={err ? `${id}-e` : undefined} /><span>{children}</span></label>
      {err && <p id={`${id}-e`} className="mt-1 font-semibold text-alert">{err}</p>}
    </div>
  );
}
export function Codes({ action, children }: { action: Action; children: React.ReactNode }) {
  const [state, run, pending] = useActionState(action, {});
  if (state.codes) return (
    <div role="status" className="space-y-5">
      <h2 className="text-2xl">Save your recovery codes</h2>
      <p>If you lose your phone, each code signs you in once. Keep them somewhere safe. We cannot show them again.</p>
      <ul className="grid grid-cols-2 gap-x-6 gap-y-2 rounded-box bg-mist p-5 font-mono">{state.codes.map((c) => <li key={c}>{c}</li>)}</ul>
      <a className="btn btn-main" href="/staff">I have saved them</a>
    </div>
  );
  return <Ctx.Provider value={{ state, pending }}><form action={run} noValidate className="space-y-5">{children}</form></Ctx.Provider>;
}
