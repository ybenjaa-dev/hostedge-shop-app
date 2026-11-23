"use client";
import { useId, useState } from "react";
import { Check, Eye, EyeOff, X } from "lucide-react";
import { AdminForm } from "@/features/admin/components/admin-form";
import { changeOwnPassword } from "../actions";

const RULES: [string, (p: string) => boolean][] = [
  ["8+ characters", (p) => p.length >= 8],
  ["Upper & lower case", (p) => /[a-z]/.test(p) && /[A-Z]/.test(p)],
  ["A number", (p) => /\d/.test(p)],
  ["A symbol", (p) => /[^A-Za-z0-9]/.test(p)],
];
const LEVELS = [["Too short", "#dc2626"], ["Weak", "#dc2626"], ["Fair", "#d97706"], ["Good", "#16a34a"], ["Strong", "#15803d"]] as const;

function PasswordInput({ id, name, label, value, onChange, autoComplete, hint, minLength }: { id: string; name: string; label: string; value: string; onChange: (v: string) => void; autoComplete: string; hint?: string; minLength?: number }) {
  const [show, setShow] = useState(false);
  return (
    <div>
      <label className="label" htmlFor={id}>{label}</label>
      <div className="relative">
        <input id={id} name={name} type={show ? "text" : "password"} required minLength={minLength} autoComplete={autoComplete} value={value} onChange={(e) => onChange(e.target.value)} className="field !pe-11" />
        <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`} aria-pressed={show} className="absolute end-1 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-lg text-muted hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand">
          {show ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
        </button>
      </div>
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </div>
  );
}

/** Change-password form with show/hide, a strength meter and a live "passwords match" check. */
export function PasswordForm() {
  const id = useId();
  const [cur, setCur] = useState(""), [next, setNext] = useState(""), [conf, setConf] = useState("");
  const passed = RULES.filter(([, f]) => f(next)).length;
  const level = next.length < 8 ? 0 : Math.max(1, passed);
  const [levelLabel, color] = LEVELS[Math.min(level, 4)]!;
  const match = conf.length > 0 && conf === next;
  const reset = () => { setCur(""); setNext(""); setConf(""); };
  return (
    <AdminForm action={changeOwnPassword} submitLabel="Update password" className="max-w-md space-y-5" onDone={(s) => { if (s?.ok) reset(); }}>
      <PasswordInput id={`${id}-cur`} name="current" label="Current password" value={cur} onChange={setCur} autoComplete="current-password" />
      <div className="space-y-2">
        <PasswordInput id={`${id}-new`} name="next" label="New password" value={next} onChange={setNext} autoComplete="new-password" minLength={8} />
        {next && (
          <div aria-live="polite">
            <div className="flex gap-1" aria-hidden>{[1, 2, 3, 4].map((i) => <span key={i} className="h-1.5 flex-1 rounded-full bg-sunken" style={i <= level ? { background: color } : undefined} />)}</div>
            <p className="mt-1 text-xs font-bold" style={{ color }}>{levelLabel}</p>
          </div>
        )}
        <ul className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
          {RULES.map(([t, f]) => { const ok = f(next); return <li key={t} className={`flex items-center gap-1.5 ${ok ? "text-ok" : "text-muted"}`}>{ok ? <Check className="size-3.5" aria-hidden /> : <X className="size-3.5 opacity-50" aria-hidden />}{t}</li>; })}
        </ul>
      </div>
      <div>
        <PasswordInput id={`${id}-conf`} name="confirm" label="Confirm new password" value={conf} onChange={setConf} autoComplete="new-password" minLength={8} />
        {conf && <p className={`mt-1 text-xs font-semibold ${match ? "text-ok" : "text-danger"}`} role="status">{match ? "Passwords match" : "Passwords don’t match yet"}</p>}
      </div>
    </AdminForm>
  );
}
